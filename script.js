document.addEventListener('DOMContentLoaded', () => {

    // ==========================================
    // 1. BASE DE DONNÉES ET GESTIONNAIRE D'ÉTAT
    // ==========================================
    const DB = {
        get: function(key) { try { return localStorage.getItem(key); } catch(e) { return null; } },
        set: function(key, val) { 
            try { localStorage.setItem(key, val); }
            catch(e) { console.warn("Erreur sauvegarde locale.", e); DB.warnQuotaOnce(); }
            if (window.SupaAuth?.currentUser && window.SyncQueue && ACTIVE_CHAR_ID && key.startsWith(ACTIVE_CHAR_ID + '_')) {
                const subKey = key.slice(ACTIVE_CHAR_ID.length + 1);
                // `dnd-avatar-src` = image source pleine résolution gardée pour le re-recadrage local
                // uniquement → jamais synchronisée au cloud (trop lourde ; l'avatar rogné, lui, l'est).
                if (!key.startsWith('dnd-theme-') && !key.startsWith('dnd-custom-background') && subKey !== 'dnd-avatar-src') {
                    window.SyncQueue.push(ACTIVE_CHAR_ID, subKey, val);
                }
            }
        },
        remove: function(key) { try { localStorage.removeItem(key); } catch(e) {} },
        // Quota du navigateur plein : l'écriture échoue silencieusement et
        // l'utilisateur croirait sa fiche sauvegardée. On l'avertit une fois
        // par session, en le renvoyant vers la sauvegarde complète.
        _quotaWarned: false,
        warnQuotaOnce: function() {
            if (this._quotaWarned) return;
            this._quotaWarned = true;
            const msg = "⚠️ Mémoire du navigateur pleine : la sauvegarde a ÉCHOUÉ. "
                      + "Fais une « Sauvegarde complète » (menu ☰) avant de fermer, "
                      + "puis allège tes images ou supprime un personnage.";
            if (window.showAppToast) window.showAppToast(msg, '#c0392b');
            else setTimeout(() => window.Dialogue.informer({ titre: 'Mémoire du navigateur pleine', message: msg, type: 'erreur' }), 200);
        },
        keys: function() { try { return Object.keys(localStorage); } catch(e) { return []; } }
    };

    // Ouvrir une fiche, revenir à l'accueil… : chaque navigation recharge la page.
    // On tente donc l'envoi AVANT de partir. Rien n'est perdu si le réseau manque :
    // la file de synchro est déjà écrite sur le disque (auth.js).
    // La page d'arrivée est celle du personnage désormais actif (`?perso=…`) : le
    // bouton retour du navigateur ramène d'où l'on vient. Pendant l'envoi,
    // l'écran de chargement recouvre la page (script de démarrage, index.html).
    function rechargerApresEnvoi() {
        const envoyer = () => (window.SyncQueue ? window.SyncQueue.quitter() : null);
        if (window.Demarrage) { window.Demarrage.aller(DB.get('dnd-active-char'), envoyer); return; }
        Promise.resolve(envoyer()).then(() => location.reload(), () => location.reload());
    }

    // Le personnage de cette page, pas celui d'un autre onglet (index.html, resoudrePerso).
    let ACTIVE_CHAR_ID = document.documentElement.getAttribute('data-perso') || null;
    let charactersList = [];
    
    try { 
        let rawList = DB.get('dnd-character-list');
        if(rawList && rawList !== 'undefined') charactersList = JSON.parse(rawList);
        if(!Array.isArray(charactersList)) charactersList = [];
    } catch(e) { charactersList = []; }

    function getStore(key, isJson = true) { 
        if(!ACTIVE_CHAR_ID) return null;
        let val = DB.get(`${ACTIVE_CHAR_ID}_${key}`); 
        if(!val || val === 'undefined') return null; 
        if(isJson) { try { return JSON.parse(val); } catch(e) { return null; } }
        return val;
    }
    function setStore(key, val, isJson = true) {
        if(!ACTIVE_CHAR_ID) return;
        DB.set(`${ACTIVE_CHAR_ID}_${key}`, isJson ? JSON.stringify(val) : val);
        // Le sac prévient les secrets (secrets-monde.js : le sac sans fond).
        if (key === 'dnd-inventory') document.dispatchEvent(new CustomEvent('fiche:inventaire'));
        // Toute écriture de la fiche : les exploits constatent l'état (exploits-suivi.js).
        document.dispatchEvent(new CustomEvent('fiche:ecrite', { detail: { key } }));
    }

    // ==========================================
    // Passerelle de stockage pour l'export / import (sheet-io.js)
    //
    // Le FORMAT des fichiers vit ailleurs ; ici on n'ouvre que la porte du
    // stockage, avec les mêmes règles que le reste du site : le cloud quand on
    // est connecté, le navigateur sinon, jamais l'un sans l'autre.
    // ==========================================
    window.SheetStore = {
        activeId: () => ACTIVE_CHAR_ID,
        /** Lecture / écriture d'une clé JSON de la fiche active, avec les mêmes
         *  règles que le reste du site (synchronisation cloud, événements). */
        get: (key) => getStore(key),
        /** Lecture brute (texte non analysé) : bonus manuels, nombres saisis. */
        raw: (key) => getStore(key, false),
        set: (key, value) => setStore(key, value),
        /** Écriture brute (texte), comme les champs de la fiche. */
        setRaw: (key, value) => setStore(key, value, false),
        list: () => charactersList.slice(),
        meta: () => charactersList.find(c => c.id === ACTIVE_CHAR_ID) || null,

        /** Toutes les clés d'une fiche, sans le préfixe du personnage. */
        async dump(charId) {
            const id = charId || ACTIVE_CHAR_ID;
            if (!id) return {};
            if (window.SupaAuth?.currentUser) {
                try {
                    const cloud = await window.SupaAuth.loadCharacterData(id);
                    if (cloud && Object.keys(cloud).length) return cloud;
                } catch (e) { /* le local fait foi en cas de panne réseau */ }
            }
            const out = {}, prefix = id + '_';
            DB.keys().forEach(k => { if (k.startsWith(prefix)) out[k.slice(prefix.length)] = DB.get(k); });
            return out;
        },

        /** Écrit un paquet de clés déjà sérialisées sur un personnage.
         *  Local d'abord (c'est ce que l'écran lit), cloud ensuite. */
        async write(charId, data) {
            const entries = Object.entries(data || {}).filter(([, v]) => v != null);
            entries.forEach(([k, v]) => {
                try { localStorage.setItem(charId + '_' + k, String(v)); }
                catch (e) { DB.warnQuotaOnce(); }
            });
            if (window.SupaAuth?.currentUser) {
                await window.SupaAuth.saveKeys(charId,
                    entries.map(([key, value]) => ({ key, value: String(value) })));
            }
        },

        /** Vide une fiche avant un écrasement, en gardant les clés que l'import
         *  va réécrire (inutile de les effacer pour les remettre juste après).
         *  Côté cloud il n'y a pas de suppression : une valeur vide se lit
         *  comme une absence partout où la fiche va chercher. */
        async clear(charId, keepKeys) {
            const keep = new Set(keepKeys || []);
            const prefix = charId + '_';
            const gone = [];
            DB.keys().forEach(k => {
                if (!k.startsWith(prefix)) return;
                const sub = k.slice(prefix.length);
                if (keep.has(sub)) return;
                DB.remove(k);
                gone.push(sub);
            });
            if (gone.length && window.SupaAuth?.currentUser) {
                await window.SupaAuth.saveKeys(charId, gone.map(key => ({ key, value: '' })));
            }
        },

        /** Crée un personnage (cloud ou local) et renvoie son identifiant. */
        async create(name, meta) {
            let id;
            if (window.SupaAuth?.currentUser) {
                const c = await window.SupaAuth.createCharacter(name);
                if (!c) throw new Error('Le cloud a refusé la création du personnage.');
                id = c.id;
            } else {
                id = 'char_' + Date.now();
            }
            charactersList.push({
                id, name,
                level: (meta && meta.level) || 1,
                class: (meta && meta.class) || ''
            });
            DB.set('dnd-character-list', JSON.stringify(charactersList));
            return id;
        },

        /** Ouvre une fiche (et recharge, comme partout ailleurs sur le site). */
        open(charId) { DB.set('dnd-active-char', charId); rechargerApresEnvoi(); },

        /** TOUT ce que le site sait de l'utilisateur, dans un seul fichier.
         *  C'est le droit à la portabilité du RGPD (art. 20) : un format
         *  structuré, courant et lisible par machine. Rien n'est filtré —
         *  y compris les personnages archivés et les réglages. */
        async portability() {
            const out = {
                format: 'bones-and-blades/portability', version: 1,
                exported: new Date().toISOString(),
                account: null, characters: [], homebrew: null, settings: {}
            };
            const user = window.SupaAuth?.currentUser;
            if (user) out.account = { id: user.id, email: user.email, created_at: user.created_at || null };

            // La liste des personnages, de toutes les sources à la fois. Un
            // export de portabilité doit être EXHAUSTIF : on ne se fie pas à
            // la seule liste en mémoire, on ramasse aussi tout identifiant qui
            // porte des clés dans le stockage (personnage archivé, liste
            // désynchronisée, reste d'un import).
            const metas = new Map();
            const add = (c) => { if (c && c.id && !metas.has(c.id)) metas.set(c.id, c); };
            (charactersList || []).forEach(add);
            try { (JSON.parse(DB.get('dnd-character-list') || '[]') || []).forEach(add); } catch (e) {}
            if (user) {
                try { ((await window.SupaAuth.loadCharacters()) || []).forEach(add); } catch (e) {}
                // La corbeille aussi (LOT 6.1) : ces personnages existent encore.
                try { ((window.SupaAuth.chargerCorbeille ? await window.SupaAuth.chargerCorbeille() : null) || []).forEach(add); } catch (e) {}
            }
            DB.keys().forEach(k => {
                const i = k.indexOf('_dnd-');
                if (i > 0) add({ id: k.slice(0, i), name: null, level: null, class: null });
            });

            for (const c of metas.values()) {
                const data = await this.dump(c.id);
                if (!Object.keys(data).length) continue;
                out.characters.push({
                    id: c.id,
                    name: c.name || data['dnd-sheet-char-name'] || 'Sans nom',
                    level: c.level != null ? c.level : (parseInt(data['dnd-sheet-char-level'], 10) || 1),
                    class: c.class || data['dnd-sheet-char-class'] || '',
                    ...(c.deleted_at ? { deleted_at: c.deleted_at } : {}),
                    data
                });
            }

            // Réglages et bibliothèque perso : globaux, hors personnage.
            DB.keys().forEach(k => {
                if (!k.startsWith('dnd-')) return;
                if (k === 'dnd-homebrew') { out.homebrew = jsonSafe(DB.get(k)); return; }
                out.settings[k] = DB.get(k);
            });
            return out;
        }
    };
    function jsonSafe(raw) { try { return JSON.parse(raw); } catch (e) { return raw; } }

    // Les règles de CE personnage (edition.js). Sans le module — page réduite,
    // test isolé — on garde le comportement d’avant : les règles 2024.
    const edition2024 = () => (window.Edition ? window.Edition.est2024() : true);

    // ==========================================
    // EFFETS VISUELS ET ÉTATS
    // ==========================================
    // Le catalogue des états, les pastilles, le widget « Tous les états » et
    // les effets sur le moteur de calcul vivent dans etats.js. Ce point
    // d’entrée garde son nom : toute la fiche l’appelle déjà dès qu’un état
    // change, et les voiles plein écran (effets.js) suivent derrière.
    function updateStatusEffects() {
        if (window.Etats) window.Etats.rendre();
        else if (window.StatusFX) window.StatusFX.refresh();
    }

    // ==========================================
    // 2. ÉCOUTEURS GLOBAUX INDÉPENDANTS
    // ==========================================
    
    // Couleurs personnalisées : posées en inline sur <body>. On n'écrit QUE ce que
    // l'utilisateur a réellement modifié — les autres variables restent celles de :root.
    const THEME_COLORS = [
        ['dnd-theme-primary',       '--primary-color',       '#7A2828', 'color-primary'],
        ['dnd-theme-accent',        '--accent-color',        '#C49B35', 'color-accent'],
        ['dnd-theme-sheet-bg',      '--sheet-bg-color',      '#FAF3E0', 'color-sheet-bg'],
        ['dnd-theme-widget-bg',     '--widget-bg',           '#FFFFFF', 'color-widget-bg'],
        ['dnd-theme-concentration', '--concentration-color', '#2980b9', 'color-concentration']
    ];

    function applyTheme() {
        const computed = getComputedStyle(document.body);
        THEME_COLORS.forEach(function(entry) {
            const key = entry[0], cssVar = entry[1], fallback = entry[2], inputId = entry[3];
            const saved = DB.get(key);
            if (saved) document.body.style.setProperty(cssVar, saved);
            else document.body.style.removeProperty(cssVar);

            const input = document.getElementById(inputId);
            if (!input) return;
            if (saved) { input.value = saved; return; }
            // Pas de couleur perso : la pastille reflète la couleur du style actif.
            const fromStyle = computed.getPropertyValue(cssVar).trim();
            input.value = /^#[0-9a-f]{6}$/i.test(fromStyle) ? fromStyle : fallback;
        });
    }
    // Le panneau d'apparence (cosmetics.js) écrit les mêmes clés `dnd-theme-*`
    // et redemande l'application : une seule fonction de vérité pour le thème.
    window.applyTheme = applyTheme;
    window.THEME_COLOR_KEYS = THEME_COLORS.map(e => e[0]);
    applyTheme();

    // --- Toasts : window.showAppToast vient de toasts.js, chargé avant ce fichier
    //     (parchemin, file d'attente, types réussite / erreur / info). ---

    // --- Suppression annulable ---
    // Remplace le couple « confirm() puis c'est perdu » par une suppression
    // immédiate assortie d'un toast « Annuler » de 6 s. Moins de friction à
    // chaque geste, et plus aucun regret définitif.
    window.showUndoToast = function(msg, onUndo, seconds) {
        const delay = (seconds || 6) * 1000;
        let t = document.getElementById('app-toast-undo');
        if (!t) {
            t = document.createElement('div'); t.id = 'app-toast-undo'; t.className = 'bb no-print';
            document.body.appendChild(t);
        }
        clearTimeout(t._timer);
        t.innerHTML = '';
        const label = document.createElement('span');
        label.className = 'undo-label'; label.textContent = msg;
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'bb-btn bb-btn-plein undo-btn'; btn.textContent = 'Annuler';
        const hide = () => { t.classList.remove('is-on'); document.body.classList.remove('undo-visible'); };
        btn.addEventListener('click', () => { clearTimeout(t._timer); hide(); try { onUndo(); } catch (e) { console.warn(e); } });
        t.appendChild(label); t.appendChild(btn);
        // Reflow forcé plutôt que requestAnimationFrame : rAF ne se déclenche pas
        // dans un onglet en arrière-plan, le toast resterait alors invisible.
        void t.offsetWidth;
        t.classList.add('is-on');
        // Les toasts montent au-dessus de cette barre (style.css, .tst-pile-bas).
        document.body.classList.add('undo-visible');
        t._timer = setTimeout(hide, delay);
    };

    /** Retire l'élément `index` d'un tableau, sauvegarde, redessine, et propose
     *  de revenir en arrière. `label` sert au message. */
    window.deleteWithUndo = function(arr, index, label, save, render) {
        if (index < 0 || index >= arr.length) return;
        const removed = arr[index];
        arr.splice(index, 1);
        save(); render();
        window.showUndoToast(`« ${label} » supprimé`, () => {
            arr.splice(Math.min(index, arr.length), 0, removed);
            save(); render();
        });
    };

    // --- Mode nuit : clair, sombre ou auto ---
    // Posé avant le premier affichage par le script de démarrage (index.html,
    // window.Demarrage), qui suit aussi l'appareil en mode auto. Les commandes du
    // menu ☰ vivent dans confort.js, chargé à l'ouverture du menu.

    // --- Préférences d'affichage des modules (menu ☰) ---
    // Câblées ICI, hors des branches accueil / fiche, pour être utilisables depuis les
    // DEUX écrans. Les boutons ciblés n'existent que sur la fiche : chaque application
    // est donc protégée, et la préférence est enregistrée dans tous les cas.
    const applyPrefTo = (id, on) => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !on); };

    const toggleSearchBtn = document.getElementById('toggle-search-btn');
    if (toggleSearchBtn) {
        const shown = (DB.get('dnd-show-search-btn') || 'true') === 'true';
        toggleSearchBtn.checked = shown;
        applyPrefTo('btn-global-search-trigger', shown);
        toggleSearchBtn.addEventListener('change', (e) => {
            DB.set('dnd-show-search-btn', e.target.checked);
            applyPrefTo('btn-global-search-trigger', e.target.checked);
        });
    }

    const toggleFloatingDice = document.getElementById('toggle-floating-dice');
    if (toggleFloatingDice) {
        const shown = (DB.get('dnd-show-floating-dice') || 'true') === 'true';
        toggleFloatingDice.checked = shown;
        applyPrefTo('btn-toggle-dice', shown);
        toggleFloatingDice.addEventListener('change', (e) => {
            DB.set('dnd-show-floating-dice', e.target.checked);
            applyPrefTo('btn-toggle-dice', e.target.checked);
            const drawer = document.getElementById('dice-drawer');
            if (!e.target.checked && drawer) drawer.classList.remove('open');
        });
    }

    // ===== SAUVEGARDE COMPLÈTE (toutes les fiches en un fichier) =====
    // Filet de sécurité : le stockage local peut être vidé par le navigateur ou
    // saturer (cf. DB.warnQuotaOnce). L'export per-fiche existant ne couvre
    // qu'un personnage à la fois.
    function collectFullBackup() {
        const data = {};
        DB.keys().forEach(k => { if (k.startsWith('dnd-') || k.includes('_dnd-')) data[k] = DB.get(k); });
        return {
            format: 'bones-and-blades-backup', version: 1,
            exportedAt: new Date().toISOString(),
            characters: (() => { try { return JSON.parse(DB.get('dnd-character-list') || '[]'); } catch (e) { return []; } })(),
            data
        };
    }

    const btnBackupExport = document.getElementById('btn-backup-export');
    if (btnBackupExport) btnBackupExport.addEventListener('click', () => {
        const backup = collectFullBackup();
        const n = backup.characters.length;
        const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `bones-and-blades-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        if (window.showAppToast) window.showAppToast(`💾 Sauvegarde de ${n} personnage${n > 1 ? 's' : ''} téléchargée`);
    });

    const backupImportInput = document.getElementById('backup-import-input');
    if (backupImportInput) backupImportInput.addEventListener('change', (e) => {
        const file = e.target.files[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = async (ev) => {
            let backup;
            try { backup = JSON.parse(ev.target.result); }
            catch (err) { window.Dialogue.informer({ titre: 'Fichier illisible', message: 'Ce fichier n’est pas lisible : il est peut-être incomplet ou modifié.', type: 'erreur' }); return; }
            if (backup.format !== 'bones-and-blades-backup' || !backup.data) {
                window.Dialogue.informer({ titre: 'Mauvais fichier', message: "Ce fichier n'est pas une sauvegarde complète Bones & Blades.", type: 'erreur' }); return;
            }
            const n = (backup.characters || []).length;
            const when = (backup.exportedAt || '').slice(0, 10);
            if (!await window.Dialogue.confirmer({
                titre: 'Restaurer cette sauvegarde ?', danger: true, confirmer: 'Restaurer',
                message: `${n} personnage(s), sauvegardés le ${when}.\n\n`
                       + `Cela REMPLACE tout le contenu actuel de ce navigateur.`
            })) return;
            // On repart d'un stockage propre pour ne pas laisser d'orphelins
            DB.keys().forEach(k => { if (k.startsWith('dnd-') || k.includes('_dnd-')) DB.remove(k); });
            Object.entries(backup.data).forEach(([k, v]) => { try { localStorage.setItem(k, v); } catch (err) { DB.warnQuotaOnce(); } });
            DB.remove('dnd-active-char');
            await window.Dialogue.informer({ titre: 'Sauvegarde restaurée', message: 'La page va se recharger.', type: 'reussite' });
            location.reload();
        };
        reader.readAsText(file);
        backupImportInput.value = '';
    });

    const cPrim = document.getElementById('color-primary'); if(cPrim) cPrim.addEventListener('input', (e) => { document.body.style.setProperty('--primary-color', e.target.value); DB.set('dnd-theme-primary', e.target.value); });
    const cAcc = document.getElementById('color-accent'); if(cAcc) cAcc.addEventListener('input', (e) => { document.body.style.setProperty('--accent-color', e.target.value); DB.set('dnd-theme-accent', e.target.value); });
    const cShBg = document.getElementById('color-sheet-bg'); if(cShBg) cShBg.addEventListener('input', (e) => { document.body.style.setProperty('--sheet-bg-color', e.target.value); DB.set('dnd-theme-sheet-bg', e.target.value); });
    const cWdBg = document.getElementById('color-widget-bg'); if(cWdBg) cWdBg.addEventListener('input', (e) => { document.body.style.setProperty('--widget-bg', e.target.value); DB.set('dnd-theme-widget-bg', e.target.value); });
    const cConc = document.getElementById('color-concentration'); if(cConc) cConc.addEventListener('input', (e) => { document.body.style.setProperty('--concentration-color', e.target.value); DB.set('dnd-theme-concentration', e.target.value); });
    const btnResetTheme = document.getElementById('btn-reset-theme'); if(btnResetTheme) btnResetTheme.addEventListener('click', () => { DB.remove('dnd-theme-primary'); DB.remove('dnd-theme-accent'); DB.remove('dnd-theme-sheet-bg'); DB.remove('dnd-theme-widget-bg'); DB.remove('dnd-theme-concentration'); applyTheme(); });

    const btnSettingsToggle = document.getElementById('btn-settings-toggle');
    const settingsDropdown = document.getElementById('settings-dropdown');
    if (btnSettingsToggle && settingsDropdown) {
        btnSettingsToggle.addEventListener('click', (e) => { e.stopPropagation(); settingsDropdown.classList.toggle('hidden'); });
    }

    // Export / import d'UNE fiche : le format vit dans sheet-io.js, l'écran
    // aussi. Ici on ne fait qu'ouvrir la fenêtre — et on garde les deux entrées
    // de menu historiques, qui mènent maintenant au même endroit.
    ['btn-export-char', 'btn-import-char'].forEach(id => {
        const b = document.getElementById(id);
        if (!b) return;
        b.addEventListener('click', () => {
            if (settingsDropdown) settingsDropdown.classList.add('hidden');
            if (window.SheetIO) window.SheetIO.open(b.dataset.ioTab);
            else window.Dialogue.informer({ titre: 'Module indisponible', message: "L'export de fiche n'a pas pu se charger. Vérifie ta connexion, puis recharge la page.", type: 'erreur' });
        });
    });

    const bgInput = document.getElementById('bg-file-input'); const CUSTOM_BG_KEY = 'dnd-custom-background-image';
    // --custom-bg : sur mobile le fond est peint par un calque fixe (body::before, cf. style.css
    // « fluidité tactile ») qui lit cette variable pour afficher l'image personnalisée.
    function applySavedBackground() { const savedBg = DB.get(CUSTOM_BG_KEY); if(savedBg && savedBg !== 'undefined') { document.body.style.backgroundImage = `url("${savedBg}")`; document.body.style.setProperty('--custom-bg', `url("${savedBg}")`); } else { document.body.style.backgroundImage = ''; document.body.style.removeProperty('--custom-bg'); } }
    applySavedBackground();
    window.applySavedBackground = applySavedBackground;

    const btnChangeBg = document.getElementById('btn-change-bg'); if(btnChangeBg && bgInput) { btnChangeBg.addEventListener('click', () => { bgInput.click(); }); }
    if(bgInput) { bgInput.addEventListener('change', (e) => { const file = e.target.files[0]; if(!file || !file.type.startsWith('image/')) return; const reader = new FileReader(); reader.onload = (event) => { const img = new Image(); img.onload = () => { const canvas = document.createElement('canvas'); const MAX_WIDTH = 1920; let width = img.width; let height = img.height; if(width > MAX_WIDTH) { height = Math.round((height * MAX_WIDTH) / width); width = MAX_WIDTH; } canvas.width = width; canvas.height = height; const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0, width, height); try { DB.set(CUSTOM_BG_KEY, canvas.toDataURL('image/jpeg', 0.7)); applySavedBackground(); window.Cosmetics?.maj(); } catch (err) { window.Dialogue.informer({ titre: 'Image trop lourde', message: "Même réduite, cette image ne tient pas dans la mémoire du navigateur. Essaie une image plus petite.", type: 'erreur' }); } bgInput.value = ''; }; img.src = event.target.result; }; reader.readAsDataURL(file); }); }
    const btnResetBg = document.getElementById('btn-reset-bg'); if(btnResetBg) { btnResetBg.addEventListener('click', () => { DB.remove(CUSTOM_BG_KEY); applySavedBackground(); window.Cosmetics?.maj(); }); }

    const btnGoHome = document.getElementById('btn-go-home'); if(btnGoHome) btnGoHome.addEventListener('click', () => { DB.remove('dnd-active-char'); rechargerApresEnvoi(); });

    const btnCreateChar = document.getElementById('btn-create-char');
    if(btnCreateChar) {
        btnCreateChar.addEventListener('click', async () => {
            const inputName = document.getElementById('new-char-name');
            // Le nom n'est plus obligatoire : à vide, on crée avec un nom par défaut
            // (l'assistant de création, lancé juste après, permet de le renommer).
            const name = (inputName ? inputName.value.trim() : '') || 'Nouveau personnage';
            let newId, newChar;
            if(window.SupaAuth?.currentUser) {
                newChar = await window.SupaAuth.createCharacter(name);
                if(!newChar) {
                    // Le refus le plus probable, c'est le quota de fiches
                    // synchronisées — refusé par la base, pas par l'écran.
                    if (window.SupaAuth.lastCreateError === 'quota') {
                        window.Dialogue.informer({
                            titre: 'Maximum de fiches synchronisées', icone: '☁',
                            message: `La base en ligne refuse une fiche de plus.

`
                                   + `Tes fiches LOCALES restent illimitées : déconnecte-toi pour en créer d’autres sur cet appareil.`
                        });
                    } else {
                        window.Dialogue.informer({ titre: 'Création impossible', message: "Le personnage n'a pas pu être créé. Réessaie dans un instant.", type: 'erreur' });
                    }
                    return;
                }
                newId = newChar.id; charactersList.push({ id: newId, name: name, level: 1, class: '' }); DB.set('dnd-character-list', JSON.stringify(charactersList)); } else { newId = 'char_' + Date.now(); charactersList.push({ id: newId, name: name, level: 1, class: '' }); DB.set('dnd-character-list', JSON.stringify(charactersList)); }
            DB.set(`${newId}_dnd-sheet-char-name`, name); DB.set('dnd-active-char', newId);
            DB.set('dnd-pj-wizard-pending', '1');   // fiche neuve → l'assistant de création se lance après le reload (pj-tutorial.js)
            rechargerApresEnvoi();
        });
    }

    const homeScreen = document.getElementById('home-screen'); const appScreen = document.getElementById('app-screen');

    // ==========================================
    // GLISSER-DÉPOSER — un seul moteur pour toutes les listes
    //
    // Les flèches ▲▼ restent : elles sont précises, accessibles au clavier,
    // et certains les préfèrent. Le glissement s'ajoute à côté.
    //
    // Pointer Events plutôt que l'API HTML5 drag : celle-ci ne fonctionne pas
    // au doigt, et une fiche se remplit beaucoup sur téléphone, en pleine
    // partie. Ici, souris et doigt suivent le même chemin.
    //
    // Sur écran tactile on exige un appui maintenu (250 ms) avant de saisir :
    // sans ça, le moindre défilement de la page arracherait une ligne.
    // ==========================================

    // ==========================================
    // COCHER UNE CASE — la petite récompense
    //
    // Une case qui bascule ne dit rien : le carré change d'état, c'est tout.
    // On y ajoute un éclat et quelques étincelles, seulement quand on COCHE
    // (décocher n'est pas une victoire), et seulement au geste de l'utilisateur.
    // ==========================================
    (function initCheckSpark() {
        const calme = () => window.matchMedia
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        function etincelles(cx, cy, n) {
            if (calme()) return;
            const couche = document.createElement('span');
            couche.className = 'chk-burst';
            couche.style.left = cx + 'px';
            couche.style.top = cy + 'px';
            for (let i = 0; i < n; i++) {
                const p = document.createElement('i');
                const a = (Math.PI * 2 * i) / n + (Math.random() - .5) * .6;
                const d = 13 + Math.random() * 15;
                p.style.setProperty('--dx', Math.cos(a) * d + 'px');
                p.style.setProperty('--dy', Math.sin(a) * d + 'px');
                p.style.animationDelay = (Math.random() * 60) + 'ms';
                couche.appendChild(p);
            }
            document.body.appendChild(couche);
            setTimeout(() => couche.remove(), 850);
        }

        document.addEventListener('change', (e) => {
            const c = e.target;
            if (!c || c.type !== 'checkbox' || !c.checked) return;
            // Une case cochée par un module (armure, assistant) n'est pas un geste.
            if (!e.isTrusted) return;
            if (!c.isConnected) return;
            const r = c.getBoundingClientRect();
            if (!r.width) return;
            // L'éclat naît sur la case elle-même…
            c.classList.remove('chk-pop');
            void c.offsetWidth;                     // force le redémarrage de l'animation
            c.classList.add('chk-pop');
            setTimeout(() => c.classList.remove('chk-pop'), 500);
            // …et les étincelles partent de son centre.
            etincelles(r.left + r.width / 2, r.top + r.height / 2, 7);
        }, true);

    })();

    window.DragSort = (function () {
        const SEUIL = 6;          // px avant qu'un mouvement compte comme un glissement
        const APPUI_LONG = 250;   // ms d'appui maintenu au doigt
        const MARGE = 60;         // px du bord où le défilement automatique s'enclenche

        /** Le premier ancêtre qui défile vraiment, sinon null (la fenêtre). */
        function zoneDefilante(el) {
            for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
                const oy = getComputedStyle(n).overflowY;
                if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 2) return n;
            }
            return null;
        }

        function enable(conteneur, opt) {
            if (!conteneur || conteneur.dataset.dragSort) return;
            conteneur.dataset.dragSort = '1';
            const itemSel = opt.itemSel;
            let ligne = null, depart = -1, actif = false, minuteur = null, pointeur = null;
            let repere = null, x0 = 0, y0 = 0, yCourant = 0, defileur = null, boucle = 0;
            let clicBloqueJusqua = 0;

            // Les lignes qui appartiennent à CE conteneur. Une zone triable
            // imbriquée (les groupes d'armes dans la liste) gère les siennes :
            // sans ce filtre, les deux zones réagissaient au même geste et la
            // ligne était déplacée deux fois.
            const siennes = (el) => el.closest('[data-drag-sort]') === conteneur;
            const items = () => [...conteneur.querySelectorAll(itemSel)].filter(siennes);

            function poserRepere(cible, avant) {
                if (!repere) { repere = document.createElement('div'); repere.className = 'ds-drop'; }
                const ref = avant ? cible : cible.nextSibling;
                if (repere.parentNode !== cible.parentNode || repere.nextSibling !== ref) {
                    cible.parentNode.insertBefore(repere, ref);
                }
            }

            function nettoyer() {
                clearTimeout(minuteur); minuteur = null;
                cancelAnimationFrame(boucle); boucle = 0;
                if (ligne) ligne.classList.remove('is-dragging', 'ds-armed');
                conteneur.classList.remove('ds-active');
                if (repere && repere.parentNode) repere.parentNode.removeChild(repere);
                try { if (pointeur != null && conteneur.hasPointerCapture(pointeur)) conteneur.releasePointerCapture(pointeur); } catch (err) {}
                repere = null; ligne = null; depart = -1; actif = false; pointeur = null; defileur = null;
                document.body.classList.remove('ds-grabbing');
            }

            // Défilement continu près des bords, même pointeur immobile : sans lui,
            // on ne peut pas sortir une ligne d'une liste plus haute que l'écran.
            function defiler() {
                if (!actif) return;
                const r = defileur ? defileur.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
                const haut = Math.max(r.top, 0) + MARGE, bas = Math.min(r.bottom, window.innerHeight) - MARGE;
                let dy = 0;
                if (yCourant < haut) dy = -Math.ceil((haut - yCourant) / 4);
                else if (yCourant > bas) dy = Math.ceil((yCourant - bas) / 4);
                if (dy) {
                    dy = Math.max(-18, Math.min(18, dy));
                    if (defileur) defileur.scrollTop += dy; else window.scrollBy(0, dy);
                }
                boucle = requestAnimationFrame(defiler);
            }

            function demarrer() {
                minuteur = null;
                if (!ligne || !ligne.isConnected) { nettoyer(); return; }
                actif = true;
                try { if (pointeur != null) conteneur.setPointerCapture(pointeur); } catch (err) {}
                ligne.classList.remove('ds-armed');
                ligne.classList.add('is-dragging');
                conteneur.classList.add('ds-active');
                document.body.classList.add('ds-grabbing');
                defileur = zoneDefilante(conteneur);
                boucle = requestAnimationFrame(defiler);
                if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) {} }
            }

            function placer(x, y) {
                const autres = items().filter(el => el !== ligne);
                if (!autres.length) return;
                const sous = document.elementFromPoint(x, y);
                let cible = sous && sous.closest(itemSel);
                if (cible && (cible === ligne || !siennes(cible))) cible = null;
                if (cible) {
                    const r = cible.getBoundingClientRect();
                    // Une liste se lit de haut en bas ; une grille de cartes, de gauche à droite.
                    poserRepere(cible, opt.axe === 'x' ? x < r.left + r.width / 2 : y < r.top + r.height / 2);
                    return;
                }
                // Hors d'une ligne (en-tête de groupe, fond de la liste) : avant
                // la première ou après la dernière, selon la hauteur du pointeur.
                const premier = autres[0], dernier = autres[autres.length - 1];
                if (y < premier.getBoundingClientRect().top) poserRepere(premier, true);
                else if (y > dernier.getBoundingClientRect().bottom) poserRepere(dernier, false);
            }

            /** Rang d'arrivée, compté sans la ligne déplacée et lu dans l'ordre du
             *  document : un repère posé en fin de groupe désigne la ligne qui
             *  suit, et non plus la fin de toute la liste. */
            function rangArrivee() {
                if (!repere || !repere.parentNode) return -1;
                const autres = items().filter(el => el !== ligne);
                const i = autres.findIndex(el => repere.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
                return i < 0 ? autres.length : i;
            }

            conteneur.addEventListener('pointerdown', (e) => {
                if (e.button != null && e.button !== 0) return;
                if (ligne) nettoyer();                     // reste d'un geste interrompu
                // Un clic sur un bouton reste un clic : on ne saisit que le fond
                // de la ligne, ou la poignée si le module en déclare une.
                if (e.target.closest('button, input, select, textarea, a, label, [contenteditable="true"]')) return;
                const l = e.target.closest(itemSel);
                if (!l || !conteneur.contains(l) || !siennes(l)) return;
                if (opt.handleSel && !e.target.closest(opt.handleSel)) return;
                ligne = l; depart = items().indexOf(l);
                x0 = e.clientX; y0 = yCourant = e.clientY;
                pointeur = e.pointerId;
                // On NE capture PAS ici. Un pointeur capturé fait retomber le
                // `click` sur le conteneur au lieu de la ligne : les cartes de
                // personnage cessaient de s'ouvrir. La capture attend que le
                // glissement soit réellement engagé (voir demarrer()).
                if (e.pointerType === 'touch') { ligne.classList.add('ds-armed'); minuteur = setTimeout(demarrer, APPUI_LONG); }
            });

            conteneur.addEventListener('pointermove', (e) => {
                if (!ligne || e.pointerId !== pointeur) return;
                // Bouton relâché hors de la liste : son `pointerup` n'est jamais
                // arrivé ici. Sans ce garde-fou, survoler la liste plus tard
                // relançait un glissement « fantôme ».
                if (e.pointerType !== 'touch' && e.buttons === 0) { nettoyer(); return; }
                if (!ligne.isConnected) { nettoyer(); return; }   // liste redessinée entre-temps
                if (!actif) {
                    const d = Math.hypot(e.clientX - x0, e.clientY - y0);
                    // Au doigt, bouger avant la fin de l'appui long = défiler : on lâche.
                    if (e.pointerType === 'touch') { if (d > SEUIL) nettoyer(); return; }
                    if (d < SEUIL) return;
                    demarrer();
                }
                e.preventDefault();
                yCourant = e.clientY;
                placer(e.clientX, e.clientY);
            }, { passive: false });

            // Au doigt, une fois le glissement engagé, la page ne doit plus défiler :
            // sinon le navigateur annule le geste (pointercancel) au premier mouvement.
            conteneur.addEventListener('touchmove', (e) => { if (actif && e.cancelable) e.preventDefault(); }, { passive: false });
            // L'appui long ouvrirait le menu contextuel du téléphone.
            conteneur.addEventListener('contextmenu', (e) => { if (ligne) e.preventDefault(); });

            // Un glissement ne se termine jamais par un clic : lâcher une arme sur
            // sa liste déclencherait aussi son bouton. Au doigt, ce clic arrive
            // parfois bien après le lâcher : on bloque donc une courte fenêtre.
            conteneur.addEventListener('click', (e) => {
                if (Date.now() < clicBloqueJusqua) { e.stopPropagation(); e.preventDefault(); }
            }, true);

            conteneur.addEventListener('pointerup', (e) => {
                if (!ligne || e.pointerId !== pointeur) return;
                if (!actif || !ligne.isConnected) { nettoyer(); return; }
                const arrivee = rangArrivee(), d = depart;
                clicBloqueJusqua = Date.now() + 350;
                nettoyer();
                if (arrivee >= 0 && d >= 0 && arrivee !== d) opt.onDrop(d, arrivee);
            });
            conteneur.addEventListener('pointercancel', () => { if (ligne) nettoyer(); });
            conteneur.addEventListener('lostpointercapture', () => { if (actif) nettoyer(); });
            // Relâché hors de la liste avant que le glissement ne commence.
            window.addEventListener('pointerup', (e) => { if (ligne && !actif && e.pointerId === pointeur) nettoyer(); });
            window.addEventListener('blur', () => { if (ligne) nettoyer(); });
            document.addEventListener('visibilitychange', () => { if (document.hidden && ligne) nettoyer(); });
        }

        /** Déplace un élément d'un tableau, de `de` vers `vers`.
         *  `vers` est un rang mesuré APRÈS retrait de l'élément — c'est ce que
         *  renvoie le lâcher. Le corriger une seconde fois annulait purement et
         *  simplement le déplacement d'un cran vers le bas. */
        function move(arr, de, vers) {
            if (de < 0 || de >= arr.length) return arr;
            const [x] = arr.splice(de, 1);
            arr.splice(Math.max(0, Math.min(vers, arr.length)), 0, x);
            return arr;
        }

        return { enable, move };
    })();

    if(!ACTIVE_CHAR_ID) { 
        if(homeScreen) homeScreen.classList.remove('hidden'); if(appScreen) appScreen.classList.add('hidden'); 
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
        const escChar = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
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
            const arr = charactersList.slice();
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
            charactersList.push({ id: newId, name: newName, level: src.level || 1, class: src.class || '' });
            DB.set('dnd-character-list', JSON.stringify(charactersList));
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
            charactersList = charactersList.filter(char => char.id !== id);
            DB.set('dnd-character-list', JSON.stringify(charactersList));
            if (!donnees) return;
            DB.keys().forEach(k => { if (k.startsWith(id + '_')) DB.remove(k); });
            // Une file d'envoi orpheline relancerait l'envoi, sans fin, vers un personnage disparu.
            DB.remove('dnd-file-sync_' + id);
            delete charMeta[id]; saveCharMeta();
            if (window.charger) window.charger('coffre').then(() => window.Coffre.effacer('vignettes', id)).catch(() => {});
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

            if (liste.length) window.charger('coffre').then(() => Promise.all(liste.map(c =>
                window.Coffre.lire('vignettes', c.id).then(v => ({ c, v }), () => ({ c, v: null }))
            ))).then(res => {
                if (jeton !== jetonCartes) return;
                res.forEach(({ c, v }) => {
                    const el = carte(c.id);
                    if (!el || !v || !v.or) return;
                    el.classList.add('a-style');
                    el.style.setProperty('--carte-or', v.or);
                    el.style.setProperty('--carte-f1', v.f1);
                    el.style.setProperty('--carte-f2', v.f2);
                    // Seul le décor du style habille la face. Une vignette d'avant (la carte
                    // complète, sans `decor`) ne prête que ses couleurs, jusqu'à ce que la
                    // fiche, rouverte, repeigne son décor au repos.
                    if (!v.decor || !v.image) return;
                    el.classList.add('a-decor');
                    const img = document.createElement('img');
                    img.className = 'vignette';
                    img.src = v.image; img.alt = ''; img.width = 270; img.height = 337;
                    const avatar = el.querySelector('.ovale');
                    if (avatar) avatar.replaceWith(img);
                });
            }).catch(() => {});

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
            window.AccueilPersos.reprendre(charactersList.filter(c => !metaOf(c.id).archived), charMeta);
            if (!visible.length) {
                listDiv.innerHTML = charactersList.length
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
                if (Array.isArray(parsed)) { charactersList = parsed; hydrateCharMetaFromCloud(parsed); }
            } catch (e) {}
            renderCharacterList();
            majCorbeille();
        };
    } else { 

        // ===== UN SORT DU SRD, TRADUIT DANS LA FORME DE LA FICHE =====
        // Une seule règle de conversion, partagée par le scribe (autocomplétion
        // du nom) et par la montée de niveau (sorts choisis à l'écran). Deux
        // conversions différentes finiraient par diverger.
        // Ce qu'on ne sait pas déduire reste vide : mieux vaut un champ vide
        // qu'une valeur inventée.
        window.srdSpellToSheet = (s) => { const f = window.SortsNiveaux.versFiche(s); return Object.assign(f, { res: spellResString(f.comp) }); };
        if(homeScreen) homeScreen.classList.add('hidden'); if(appScreen) appScreen.classList.remove('hidden'); 

        let invCategories = getStore('dnd-inv-categories') || []; let atkCategories = getStore('dnd-atk-categories') || [];

        // ===== MONTÉE DE NIVEAU =====
        // Applique ce qui est déductible sans ambiguïté : niveau, dé de vie
        // supplémentaire, bonus de maîtrise (recalculé par le listener existant
        // sur #char-level), et annonce les aptitudes réellement gagnées.
        //
        // Ces aptitudes sont lues dans `levels[]` / `features[].level` de la
        // classe — que celle-ci vienne du SRD ou de l'éditeur de contenu perso :
        // même forme de données, même comportement. La table codée en dur qui
        // suit ne sert plus que de secours quand les règles ne sont pas
        // chargeables (hors connexion au tout premier lancement).
        const HIT_DIE_FALLBACK = {
            barbare: 12, guerrier: 10, paladin: 10, rodeur: 10,
            barde: 8, clerc: 8, druide: 8, moine: 8, roublard: 8, occultiste: 8,
            ensorceleur: 6, magicien: 6
        };
        const classKey = (s) => String(s || '').toLowerCase()
            .normalize('NFD').replace(/[̀-ͯ]/g, '').trim().split(/[\s/,]+/)[0];

        // Retrouve la classe et la sous-classe saisies sur la fiche.

        // ===== ÉCRAN DE MONTÉE DE NIVEAU =====
        // Remplace l'ancien confirm(). Le principe : on construit d'abord un
        // PLAN (tout ce que le niveau apporte), on l'affiche, et rien n'est
        // écrit sur la fiche tant que le joueur n'a pas validé. Annuler ou
        // Échap = aucun effet de bord, pas même le niveau.
        //
        // Deux chemins depuis l'écran :
        //   « Tout appliquer »   applique le plan tel quel ;
        //   « Choisir moi-même » ouvre les cases à cocher et les réglages,
        //                        l'écran reste ouvert jusqu'à « Valider ».
        //
        // Les données viennent de SRD.levelInfo(), qui traite une classe perso
        // exactement comme une classe officielle. Une classe qui n'a que des
        // features[].level (pas de table de progression) donne donc un plan
        // valable : aptitudes + dé de vie + PV, sans emplacements de sorts.

        const LVUP_ABILITIES = [
            ['str', 'Force'], ['dex', 'Dextérité'], ['con', 'Constitution'],
            ['int', 'Intelligence'], ['wis', 'Sagesse'], ['cha', 'Charisme']
        ];
        const lvupAbName = (id) => (LVUP_ABILITIES.find(a => a[0] === id) || [, id])[1];
        const lvupNum = (id) => parseInt(document.getElementById(id)?.value, 10) || 0;
        const lvupSigned = (n) => (n >= 0 ? '+' + n : String(n));
        const lvupInt = (v) => parseInt(v, 10) || 0;

        /** Rang de sort le plus haut réellement lançable à ce niveau
         *  (emplacements classiques ou magie de pacte). 0 = pas de magie. */
        function lvupMaxRank(inf) {
            if (!inf) return 0;
            let m = 0;
            if (inf.spell_slots) Object.keys(inf.spell_slots).forEach(r => {
                if (lvupInt(inf.spell_slots[r]) > 0) m = Math.max(m, lvupInt(r));
            });
            if (inf.class_specific && lvupInt(inf.class_specific.spell_slots_count) > 0) {
                m = Math.max(m, lvupInt(inf.class_specific.slot_level));
            }
            return m;
        }

        /** Est-ce l'aptitude « Amélioration de caractéristique » ?
         *  L'identifiant SRD suffit ; le nom sert de secours pour le contenu
         *  perso. « Amélioration d'ennemi juré » (rôdeur) ne doit PAS matcher. */
        function isAsiFeature(f) {
            if (!f) return false;
            if (String(f.id || '') === 'amelioration-de-caracteristique') return true;
            return /am[ée]lioration\s+de\s+caract/i.test(String(f.name || ''));
        }

        /** Valeur d'une colonne de table de progression, où qu'elle vive :
         *  soit dans class_specific, soit directement sur la ligne. */
        function lvupColVal(inf, col) {
            if (!inf || !col) return undefined;
            if (col.field === 'class_specific') return inf.class_specific ? inf.class_specific[col.key] : undefined;
            return inf[col.field || col.key];
        }

        /** Les classes du héros, et celle qui va gagner ce niveau.
         *  `cible` peut nommer une classe déjà présente, ou une toute nouvelle
         *  (multiclassage) ; sans rien, c'est la classe principale qui monte. */
        async function lvupClasses(cible) {
            let liste = [];
            try {
                await window.charger('multiclasse');
                liste = window.Multiclasse.liste();
            } catch (e) {
                const nom = document.getElementById('char-class')?.value || '';
                liste = nom ? [{ id: null, nom, niveau: lvupNum('char-level') || 1,
                                 sousClasse: document.getElementById('char-subclass')?.value || '' }] : [];
            }
            if (!liste.length) liste = [{ id: null, nom: '', niveau: lvupNum('char-level') || 1, sousClasse: '' }];
            let entree = null;
            if (cible && cible.nouvelle) {
                entree = { id: cible.id || null, nom: cible.nom || '', niveau: 0, sousClasse: '', nouvelle: true };
            } else if (cible) {
                entree = liste.find(c => (cible.id && c.id === cible.id) || c.nom === cible.nom) || null;
            }
            return { liste, entree: entree || liste[0] };
        }

        /** Construit le plan de montée. Ne touche à RIEN sur la fiche.
         *  `from` est le niveau TOTAL du personnage ; la classe qui monte, elle,
         *  a son propre niveau, et c'est lui qui commande ses aptitudes. */
        async function buildLevelUpPlan(from, cible) {
            const to = from + 1;
            const { liste: classes, entree } = await lvupClasses(cible);
            const multi = classes.length > 1 || !!(entree && entree.nouvelle);
            const className = entree.nom || document.getElementById('char-class')?.value || '';

            // La fiche de règles de CETTE classe, et sa sous-classe à elle.
            let cls = null, sub = null, cat = [];
            try {
                cat = await window.SRD.category('classes');
                cls = (window.Multiclasse && window.Multiclasse.trouverClasse)
                    ? window.Multiclasse.trouverClasse(cat, entree)
                    : await window.SRD.classByName(className);
                if (cls && entree.sousClasse) sub = window.SRD.subclassByName(cls, entree.sousClasse);
                // Une fiche à classe unique garde son ancien comportement : la
                // sous-classe du champ de la fiche fait foi si l'entrée n'en porte pas.
                if (cls && !sub && !multi) sub = window.SRD.subclassByName(cls, document.getElementById('char-subclass')?.value || '');
            } catch (e) { cls = null; sub = null; }

            // Le niveau DE CLASSE : c'est lui qui dit quelles aptitudes arrivent.
            const clsFrom = Math.max(0, parseInt(entree.niveau, 10) || 0);
            const clsTo = clsFrom + 1;
            const info = cls ? window.SRD.levelInfo(cls, clsTo, sub) : null;
            const prev = (cls && clsFrom >= 1) ? window.SRD.levelInfo(cls, clsFrom, sub) : null;
            const die = (cls && Number(cls.hit_die)) || HIT_DIE_FALLBACK[classKey(className)] || 0;

            const plan = {
                from, to, cls, sub, info, className,
                classes, entree, multi, catalogue: cat,
                classeNiveau: { from: clsFrom, to: clsTo },
                nouvelleClasse: clsFrom === 0,
                subName: (sub && sub.name) || '',
                die, warnings: [],
                prof: null, hitDice: null, hp: null,
                slots: [], pact: null, columns: [], features: [], asi: null
            };

            if (!cls) {
                plan.warnings.push('Cette classe n’est pas dans « Mon contenu » : ses aptitudes '
                    + 'sont à noter toi-même sur la fiche. Le reste s’applique quand même.');
            }
            if (!die) plan.warnings.push('Dé de vie inconnu : renseigne-le toi-même dans le bloc Repos.');
            if (plan.nouvelleClasse) {
                plan.warnings.push(`Premier niveau de ${className || 'cette classe'} : tu ne reçois ni son `
                    + 'équipement de départ, ni les points de vie maximum du niveau 1 — seulement '
                    + 'ce que le multiclassage accorde. Vérifie les maîtrises gagnées (bouton ⚙ à côté de « Classe »).');
            }

            // Bonus de maîtrise. Multiclassé, il suit le niveau TOTAL du
            // personnage, jamais la table d'une seule classe (règle explicite des
            // deux éditions). Classe unique : la table de la classe fait foi, une
            // classe perso pouvant avoir sa propre progression.
            const profNow = parseInt(document.getElementById('prof-bonus')?.value, 10) || (Math.floor((from - 1) / 4) + 2);
            const profNew = (!multi && info && info.prof_bonus != null)
                ? Number(info.prof_bonus) : (Math.floor((to - 1) / 4) + 2);
            plan.prof = { from: profNow, to: profNew, changed: profNew !== profNow };

            // Dés de vie. La réserve grossit d'un dé quel que soit le cas ; en
            // revanche la fiche n'a qu'UNE taille de dé, alors que le multiclassage
            // en donne souvent plusieurs. On ne change la taille que si toutes les
            // classes s'accordent, et on le dit sinon.
            const hdMax = lvupNum('hd-max');
            plan.hitDice = { from: hdMax, to: hdMax + 1 };
            plan.desMelanges = '';
            if (multi) {
                try {
                    const apres = classes.map(c => (c.nom === entree.nom)
                        ? Object.assign({}, c, { niveau: clsTo }) : c);
                    if (plan.nouvelleClasse) apres.push({ id: entree.id, nom: entree.nom, niveau: 1 });
                    const dv = window.Multiclasse.desDeVie(apres, await window.SRD.category('classes'));
                    if (dv.groupes.length > 1) plan.desMelanges = dv.texte;
                } catch (e) { /* sans les règles, on garde le dé de la classe qui monte */ }
            }
            if (plan.desMelanges) {
                plan.warnings.push(`Tes classes n’ont pas le même dé de vie (${plan.desMelanges}). `
                    + 'Au repos court, tu choisiras lequel lancer.');
            }

            // Points de vie : moyenne du dé + mod. de Constitution (minimum 1).
            const conMod = getModifier(lvupNum('stat-con') || 10);
            const avg = die ? Math.floor(die / 2) + 1 : 0;
            plan.hp = {
                die, conMod, average: avg,
                value: die ? Math.max(1, avg + conMod) : 0,
                current: lvupNum('hp-max')
            };

            // Emplacements de sorts. Classe unique : la table de la classe. Plusieurs
            // classes : la table « Incantateur multiclassé », lue dans les règles de
            // l'édition en vigueur (multiclasse.js). Dans les deux cas on ne PROPOSE
            // que ce qui augmente — des emplacements venus d'ailleurs ne sont jamais
            // retirés, et la case reste décochable.
            let slotsSource = (info && info.spell_slots) ? info.spell_slots : null;
            if (multi) {
                try {
                    const apres = classes.map(c => (c.nom === entree.nom)
                        ? Object.assign({}, c, { niveau: clsTo }) : c);
                    if (plan.nouvelleClasse) apres.push({ id: entree.id, nom: entree.nom, niveau: 1 });
                    const prop = await window.Multiclasse.proposition(apres);
                    if (prop.parRang) { slotsSource = prop.parRang; plan.incantateur = prop.niveauIncantateur; }
                    (prop.avertissements || []).forEach(a => plan.warnings.push(a));
                } catch (e) {
                    plan.warnings.push('La table des incantateurs multiclassés n’a pas pu être lue : '
                        + 'vérifie tes emplacements à la main.');
                    slotsSource = null;
                }
            }
            // Classe écrite à la main : les règles ne la donnent pas, mais son nom suffit pour ses emplacements.
            if (!cls && !multi) {
                try {
                    await window.charger('classes');
                    const CC = window.ClassesConnues, ecrite = CC.ecrire(entree.nom), en2024 = window.SRD.getEdition() === '2024';
                    const pour = (n) => (ecrite && ecrite.id && n > 0 ? CC.emplacements(ecrite, n, en2024) : null);
                    const ici = pour(clsTo), pacte = ici && Object.entries(ici).find(([, x]) => x.pacte);
                    if (!pacte) slotsSource = ici;
                    else {
                        const rank = Number(pacte[0]), count = pacte[1].total, have = (spellSlotsData[rank - 1] || {}).total || 0;
                        const [vieux, avant] = Object.entries(pour(clsTo - 1) || {})[0] || [], oldRank = Number(vieux) || 0;
                        const oldHave = oldRank ? ((spellSlotsData[oldRank - 1] || {}).total || 0) : 0;
                        const clear = (oldRank && oldRank !== rank && oldHave === avant.total) ? oldRank : 0, to = Math.max(count, have);
                        if (to > have || clear) plan.pact = { rank, count, from: have, to, clear, cleared: oldHave };
                    }
                } catch (e) { /* sans ce fichier, les emplacements se notent à la main */ }
            }
            if (slotsSource) {
                Object.keys(slotsSource).forEach(r => {
                    const rank = parseInt(r, 10);
                    if (!(rank >= 1 && rank <= 9)) return;
                    const want = parseInt(slotsSource[r], 10) || 0;
                    const dispo = spellSlotsData[rank - 1] || {};
                    // Les emplacements de pacte ont leur propre ligne : on ne les
                    // compte pas comme des emplacements ordinaires déjà acquis.
                    const have = dispo.pacte ? 0 : (dispo.total || 0);
                    if (want > have) plan.slots.push({ rank, from: have, to: want });
                });
                plan.slots.sort((a, b) => a.rank - b.rank);
            }

            // Magie de pacte (occultiste) : le rang monte et les emplacements
            // du rang précédent disparaissent — une seule et même ligne.
            // Deux garde-fous, pour ne jamais retirer des emplacements qui
            // viennent d'ailleurs (multiclassé, saisie manuelle) :
            //   · le rang visé n'est jamais RÉDUIT, seulement complété ;
            //   · l'ancien rang n'est vidé que s'il correspond exactement à ce
            //     que la magie de pacte y avait mis au niveau précédent.
            const cs = info && info.class_specific;
            const pcs = prev && prev.class_specific;
            if (cs && cs.spell_slots_count) {
                const rank = parseInt(cs.slot_level, 10) || 1;
                const count = parseInt(cs.spell_slots_count, 10) || 0;
                const have = (spellSlotsData[rank - 1] || {}).total || 0;
                const to = Math.max(count, have);
                const oldRank = (pcs && pcs.slot_level) ? parseInt(pcs.slot_level, 10) : 0;
                const oldCount = (pcs && pcs.spell_slots_count) ? parseInt(pcs.spell_slots_count, 10) : 0;
                const oldHave = oldRank ? ((spellSlotsData[oldRank - 1] || {}).total || 0) : 0;
                const clear = (oldRank && oldRank !== rank && oldCount && oldHave === oldCount) ? oldRank : 0;
                if (to > have || clear) plan.pact = { rank, count, from: have, to, clear, cleared: oldHave };
            }

            // Colonnes de la table (rages, ki, attaque sournoise…) : rappel
            // seulement, la fiche n'a pas de champ dédié pour les accueillir.
            // Les colonnes de sorts sont traitées par la ligne « Sorts », qui
            // fait bien mieux que rappeler un nombre : elle laisse le choisir.
            const skipCols = new Set(['spell_slots_count', 'slot_level',
                                      'cantrips_known', 'spells_known']);
            ((cls && cls.level_columns) || []).forEach(col => {
                if (skipCols.has(col.key)) return;
                const v = lvupColVal(info, col);
                if (v == null) return;
                const p = lvupColVal(prev, col);
                if (String(p) === String(v)) return;
                plan.columns.push({ label: col.label || col.key, from: p, to: v });
            });

            // Sorts : le niveau dit combien on en apprend, la liste de la
            // classe dit lesquels sont possibles. Les deux sont chargés ici
            // pour que l'écran n'ait plus qu'à les afficher.
            plan.spells = await buildSpellPlan(plan, prev, info);

            // Aptitudes. L'amélioration de caractéristique est mise à part :
            // c'est un choix, pas une capacité à recopier sur la fiche.
            ((info && info.features) || []).forEach(f => {
                if (isAsiFeature(f)) {
                    if (!plan.asi) plan.asi = { name: f.name, text: f.text };
                    return;
                }
                plan.features.push({
                    id: f.id, name: f.name, text: f.text, from: f.from,
                    subclass: !!f.subclass, options: f.options || null
                });
            });

            // Sous-classe : le niveau où elle se choisit, ou le rattrapage.
            plan.subclass = buildSubclassStep(plan);
            // Aptitudes qui portent un choix (style de combat, pacte, métamagie…).
            plan.features.forEach(f => { f.choice = lvupFeatureChoice(plan, f); });

            return plan;
        }

        // ---------- Les choix portés par une aptitude ----------
        // « Style de combat », « Pacte », « Métamagie » : le SRD énonce un choix
        // puis aligne ses options. Mais tous les options[] ne sont pas des
        // choix — « Sorts » du barde ou « Le ki » du moine sont des
        // sous-sections, acquises en bloc. C'est le TEXTE du parent qui
        // tranche ; au moindre doute le bloc reste facultatif et ne verrouille
        // rien, parce qu'une heuristique qui bloque une montée de niveau est
        // pire que pas d'heuristique du tout.
        const LVUP_CHOICE_STRONG =
            /choisis(?:sez|)\s+(?:l[’']\s*)?(?:un|une|deux|trois|quatre|cinq)\b|l[’'](?:une|un)\s+des|au choix/i;
        const LVUP_CHOICE_WEAK = /choisi/i;
        const LVUP_NUM_FR = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5 };

        /** Le niveau auquel une aptitude apparaît pour la première fois. */
        function lvupFirstLevel(cls, f) {
            const src = ((cls && cls.features) || []).find(x => x.id === f.id || x.name === f.name);
            if (!src) return 0;
            const list = src.levels || (src.level ? [src.level] : []);
            return list.length ? Math.min.apply(null, list.map(Number)) : 0;
        }

        function lvupFeatureChoice(plan, f) {
            const opts = Array.isArray(f.options) ? f.options : [];
            if (opts.length < 2) return null;
            const txt = (Array.isArray(f.text) ? f.text : [f.text || '']).join(' ');
            const strong = LVUP_CHOICE_STRONG.test(txt);
            if (!strong && !LVUP_CHOICE_WEAK.test(txt)) return null;

            let count = 1;
            const m = txt.match(/choisis(?:sez|)\s+(?:l[’']\s*)?(un|une|deux|trois|quatre|cinq)\b/i);
            if (m) count = LVUP_NUM_FR[m[1].toLowerCase()] || 1;
            // « Vous en recevez une autre aux niveaux 10 et 17 » : aux niveaux
            // suivants, c'est UNE de plus, pas la fournée du début.
            const first = lvupFirstLevel(plan.cls, f);
            if (first && plan.classeNiveau.to > first && /(?:une|un)\s+autre|suppl[ée]mentaire/i.test(txt)) count = 1;
            count = Math.max(1, Math.min(count, opts.length));

            // Ce qui est déjà écrit sur la fiche ne se reprend pas.
            const taken = new Set(traits.map(t => window.SRD.fold(t.name || '')));
            return {
                name: f.name, count, required: strong,
                options: opts.map(o => ({
                    id: o.id || window.SRD.fold(o.name || ''),
                    name: o.name || '',
                    text: (Array.isArray(o.text) ? o.text : [o.text || '']).join(' '),
                    taken: taken.has(window.SRD.fold(f.name + ' : ' + (o.name || '')))
                })),
                chosen: new Set()
            };
        }

        // ---------- La sous-classe ----------
        // Le niveau où elle se choisit se LIT dans les données : c'est le plus
        // petit niveau porté par les aptitudes des sous-classes. Aucune table à
        // écrire, et une classe perso est traitée exactement comme une autre.
        function lvupSubclassLevel(cls) {
            const subs = (cls && cls.subclasses) || [];
            const minimum = (liste) => {
                let at = 0;
                liste.forEach(s => (s.features || []).forEach(f => {
                    const lv = Number(f.level) || 0;
                    if (lv && (!at || lv < at)) at = lv;
                }));
                return at;
            };
            // Les sous-classes officielles fixent le niveau : une création maison ne doit
            // pas le décaler. Une classe entièrement maison suit ses propres niveaux, et
            // le niveau 3 si aucun n'est saisi.
            return minimum(subs.filter(s => s.source !== 'perso')) || minimum(subs) || (subs.length ? 3 : 0);
        }

        function buildSubclassStep(plan) {
            const subs = (plan.cls && plan.cls.subclasses) || [];
            if (!subs.length) return null;
            const at = lvupSubclassLevel(plan.cls);
            if (!at) return null;
            const typed = plan.multi
                ? String((plan.entree && plan.entree.sousClasse) || '').trim()
                : (document.getElementById('char-subclass')?.value || '').trim();
            if (plan.classeNiveau.to === at) {
                return { at, list: subs, chosen: plan.sub || null, required: !plan.sub, late: false };
            }
            // Rattrapage : le niveau est passé et la fiche n'en porte aucune.
            // Proposé, jamais imposé — un multiclassé peut avoir ses raisons.
            if (plan.classeNiveau.to > at && !typed) {
                return { at, list: subs, chosen: null, required: false, late: true };
            }
            return null;
        }

        /** Les aptitudes qu'une sous-classe donne À CE NIVEAU. */
        function lvupSubFeatures(plan, sub) {
            // Une sous-classe qu'on vient de choisir (en retard, ou maison avec des niveaux
            // plus bas ou vides) donne aussi ses aptitudes passées : sinon elles ne
            // viendraient jamais. Chacune reste décochable à l'écran.
            const rattrape = !!sub && sub !== plan.sub;
            return ((sub && sub.features) || [])
                .filter(f => Number(f.level) === plan.classeNiveau.to
                    || (rattrape && (Number(f.level) || 0) < plan.classeNiveau.to))
                .map(f => ({ id: f.id, name: f.name, text: f.text, from: sub.name,
                             subclass: true, options: f.options || null }));
        }

        /** Choisir une sous-classe à l'écran : ses aptitudes du niveau rejoignent
         *  le plan aussitôt, comme si elle avait toujours été sur la fiche. */
        function lvupChooseSubclass(plan, sub) {
            plan.subclass.chosen = sub;
            plan.subName = sub ? sub.name : ((plan.sub && plan.sub.name) || '');
            plan.features = plan.features.filter(f => !f.subclass)
                .concat(lvupSubFeatures(plan, sub));
            plan.features.forEach(f => { if (!f.choice) f.choice = lvupFeatureChoice(plan, f); });
        }

        // ---------- Sorts gagnés au niveau ----------
        // Le principe est celui de Baldur's Gate 3 : à la montée, on voit la
        // liste de sa classe, on coche ce qu'on apprend, et les sorts partent
        // directement dans le grimoire. Rien n'est deviné : le nombre vient de
        // la table de progression, la liste vient des sorts qui déclarent la
        // classe. Une classe perso munie d'une colonne « Sorts connus » se
        // comporte donc comme un barde, sans une ligne de code de plus.

        // Combien de sorts une classe à grimoire copie à chaque niveau. Le SRD
        // l'écrit dans le texte de l'aptitude, pas dans une table : il n'y a
        // rien à lire, seulement à savoir.
        const SPELLBOOK_GAIN = { wizard: 2 };

        const SP_SCHOOL_FR = {
            abjuration: 'abjuration', conjuration: 'invocation', divination: 'divination',
            enchantment: 'enchantement', evocation: 'évocation', illusion: 'illusion',
            necromancy: 'nécromancie', transmutation: 'transmutation'
        };
        const spRankLabel = (r) => (r === 0 ? 'Sorts mineurs' : 'Niveau ' + r);
        const spPlural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

        async function buildSpellPlan(plan, prev, info) {
            const cls = plan.cls;
            const rankBefore = lvupMaxRank(prev);
            const rankAfter = lvupMaxRank(info);
            const cantripsUp = Math.max(0, lvupInt(info && info.cantrips_known) - lvupInt(prev && prev.cantrips_known));
            const knownUp = Math.max(0, lvupInt(info && info.spells_known) - lvupInt(prev && prev.spells_known));
            const bookUp = (cls && SPELLBOOK_GAIN[cls.id]) || 0;
            if (!cantripsUp && !knownUp && !bookUp && !rankAfter && !plan.slots.length && !plan.pact) return null;

            // Comment cette classe apprend : liste fermée de sorts connus,
            // grimoire à recopier, ou préparation dans toute la liste.
            const kind = (info && info.spells_known != null) ? 'known'
                       : (bookUp ? 'book'
                       : (((cls && cls.spellcasting) || rankAfter) ? 'prepared' : null));
            if (!kind) return null;

            const have0 = spells.filter(s => (parseInt(s.level, 10) || 0) === 0).length;
            const haveN = spells.length - have0;
            const known = new Set(spells.map(s => window.SRD.fold(s.name || '')));

            // Les sorts déjà connus restent dans la liste, marqués : les
            // retirer donnerait l'illusion qu'ils n'existent pas.
            let catalog = [];
            try {
                catalog = (await window.SRD.spellsForClass(cls && cls.id, rankAfter))
                    .map(s => Object.assign({}, s, { known: known.has(window.SRD.fold(s.name || '')) }));
            } catch (e) { catalog = []; }

            const byId = new Map(catalog.map(s => [s.id, s]));
            const ranks = [...new Set(catalog.map(s => parseInt(s.level, 10) || 0))].sort((a, b) => a - b);

            return {
                kind, cantripsUp,
                // Sorts (hors mineurs) que le niveau octroie.
                need: kind === 'book' ? bookUp : knownUp,
                rank: rankAfter,
                newRank: rankAfter > rankBefore ? rankAfter : 0,
                // Ce qui manque VRAIMENT sur la fiche, quand la table le dit.
                missing0: info && info.cantrips_known != null
                    ? Math.max(0, lvupInt(info.cantrips_known) - have0) : 0,
                missingN: info && info.spells_known != null
                    ? Math.max(0, lvupInt(info.spells_known) - haveN) : 0,
                // Les listes fermées autorisent un échange à chaque niveau.
                canSwap: kind === 'known' && spells.length > 0,
                catalog, byId, ranks,
                mine: spells.map((s, i) => ({ i, name: s.name || '', level: parseInt(s.level, 10) || 0 }))
                    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'fr')),
                chosen: new Set(), swap: -1
            };
        }

        // ---------- Registre de progression : le livre ----------
        // Le panneau reprend la métaphore que le site possède déjà, celle du
        // grimoire : une double page. À gauche, ce qui ne bouge pas — le
        // niveau, le fil des étapes, et le récapitulatif VIVANT de ce qu'on
        // gagne. À droite, l'étape courante et elle seule. Un seul défilement,
        // celui de la page de droite.
        //
        // Il n'y a plus de mode « récapitulatif » et de mode « choisir » : tout
        // est actionnable en permanence. Ce qui empêche de finir n'est plus un
        // bandeau rouge mais un ⚠ sur l'étape fautive et un bouton « Terminer »
        // grisé qui, cliqué, emmène droit à cette étape.

        const LVUP_STEP_NAMES = {
            classe: 'Classe',
            recap: 'Niveau et PV', subclass: 'Sous-classe', feats: 'Aptitudes',
            asi: 'Caractéristique ou don', spells: 'Sorts'
        };

        /** Les étapes réellement utiles à CETTE montée : une seule pour un
         *  guerrier niveau 5, quatre pour un magicien niveau 4. */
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
                    <input type="text" class="lvup-feat-name" placeholder="Nom du don — tape pour chercher"
                           aria-label="Nom du don">
                    <textarea class="lvup-feat-desc" rows="3"
                              placeholder="Ce que le don apporte (rempli tout seul si tu le choisis dans la liste)."
                              aria-label="Description du don"></textarea>
                    <div class="lvup-feat-note">La liste vient de « Mon contenu ». Tu peux aussi taper simplement le nom.</div>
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
            if (pick.swap >= 0 && spells[pick.swap]) {
                removed = spells[pick.swap].name || '';
                spells.splice(pick.swap, 1);
            }
            let added = 0;
            const names = [];
            for (const id of pick.ids) {
                let full = null;
                try { full = await window.SRD.entry('spells', id); } catch (e) {}
                if (!full) continue;
                const f = window.srdSpellToSheet(full);
                // Un sort déjà inscrit ne l'est pas deux fois.
                if (spells.some(s => window.SRD.fold(s.name || '') === window.SRD.fold(f.name))) continue;
                spells.push(Object.assign(f, { prepared: true, pinned: false }));
                names.push(f.name);
                added++;
            }
            if (added || removed) { setStore('dnd-spells', spells);  }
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

            const book = ov.querySelector('.lvup-book');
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
                    const cls = nom ? window.Multiclasse.trouverClasse(plan.catalogue, { nom }) : null;
                    if (!zonePrereq) return;
                    if (!cls) { zonePrereq.textContent = nom ? 'Classe inconnue des règles — la saisie libre marche quand même.' : ''; return; }
                    const manques = await window.Multiclasse.prerequisManquants(
                        plan.classes.concat([{ id: cls.id, nom: cls.name, niveau: 1 }]));
                    zonePrereq.innerHTML = manques.length
                        ? manques.map(m => `<p class="lvup-cl-warn">⚠ ${escAb(m)}</p>`).join('')
                        : `<p class="lvup-cl-ok">✓ ${escAb(cls.name)} — prérequis remplis. Dé de vie d${escAb(cls.hit_die || '?')}.</p>`;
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
                const deja = spellSlotsData[plan.pact.rank - 1] || {}, mele = !!slotMap[plan.pact.rank] || (deja.total > 0 && !deja.pacte);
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
            updateStatsAndSkills();

            // 10. Le don, s'il remplace l'amélioration de caractéristique.
            //    Il part dans « Capacités » avec le type « feat », comme s'il
            //    avait été saisi à la main dans le module.
            let featDone = '';
            if (plan.asi && ov.querySelector('input[name="lvup-asi-mode"]:checked')?.value === 'feat') {
                const name = ov.querySelector('.lvup-feat-name').value.trim();
                if (name && window.SheetApi) {
                    window.SheetApi.addTraits([{
                        name, type: 'feat', level: plan.to,
                        desc: ov.querySelector('.lvup-feat-desc').value.trim()
                    }]);
                    featDone = name;
                }
            }

            // 11. Sorts choisis à l'écran. Le choix est figé MAINTENANT, avant
            //     toute attente : l'écran se referme pendant l'écriture.
            const spellPick = lvupReadSpells(ov, plan);

            // Le champ Niveau pulse en or.
            const grp = lvlEl.closest('.level-group');
            if (grp) { grp.classList.remove('is-levelling'); void grp.offsetWidth; grp.classList.add('is-levelling'); }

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
                const have0 = spells.filter(s => (parseInt(s.level, 10) || 0) === 0).length;
                const m0 = (inf && inf.cantrips_known != null)
                    ? Math.max(0, lvupInt(inf.cantrips_known) - have0) : 0;
                const mN = (inf && inf.spells_known != null)
                    ? Math.max(0, lvupInt(inf.spells_known) - (spells.length - have0)) : 0;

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

        const btnLevelUp = document.getElementById('btn-level-up');
        if (btnLevelUp) btnLevelUp.addEventListener('click', async () => {
            const lvlEl = document.getElementById('char-level');
            if (!lvlEl) return;
            const lvl = parseInt(lvlEl.value, 10) || 1;
            if (lvl >= 20) {
                if (window.showAppToast) window.showAppToast('Niveau 20 : maximum atteint.', '#8a6320');
                return;
            }
            if (document.getElementById('levelup-plan')) return;
            if (getStore('dnd-forme-active')) {
                window.Dialogue.informer({ titre: 'Reprends ta forme d’abord', icone: '🐾',
                    message: 'Tu es sous une autre forme : ses caractéristiques s’affichent à la place des tiennes. Reprends ta forme avant de monter de niveau.' });
                return;
            }
            btnLevelUp.disabled = true;
            try {
                openLevelUpScreen(await buildLevelUpPlan(lvl));
            } catch (e) {
                console.error('[montée de niveau]', e);
                if (window.showAppToast) window.showAppToast('Impossible de préparer la montée de niveau.', '#c0392b');
            } finally {
                btnLevelUp.disabled = false;
            }
        });

        /** Verse des aptitudes de classe dans le module « Capacités » de la fiche.
         *  Les doublons sont ignorés : monter deux fois au même niveau après un
         *  retour en arrière ne duplique rien. */
        function addFeaturesAsTraits(list, level) {
            let added = 0;
            list.forEach(f => {
                const desc = Array.isArray(f.text) ? f.text.join('\n\n') : (f.text || '');
                // Une aptitude qui s'améliore (Inspiration bardique…) revient plusieurs fois
                // dans les règles avec le même texte : une seule ligne suffit sur la fiche.
                if (traits.some(t => t.name === f.name && ((t.level || 0) === level || (t.desc || '') === desc))) return;
                traits.push({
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
            setStore('dnd-traits', traits);
            
            if (window.showAppToast) window.showAppToast(added > 1 ? `${added} capacités ajoutées à la fiche.` : 'Une capacité ajoutée à la fiche.', '#3d7a3d');
        }

        // ===== Passerelle pour l'assistant de création (pj-tutorial.js) =====
        // L'assistant remplit lui-même les champs simples (valeur + événement
        // input, la sauvegarde du site fait le reste). Tout ce qui vit dans un
        // tableau — maîtrises, capacités, inventaire, emplacements de sorts —
        // passe par ici : c'est le seul endroit qui connaît ces structures.
        window.SheetApi = {
            /** level : 0 aucune · 1 maîtrise · 2 expertise */
            setSkillProf(skillId, level) {
                const hidden = document.getElementById('prof-' + skillId);
                if (!hidden) return false;
                hidden.value = level;
                setStore('dnd-sheet-prof-' + skillId, level, false);
                updateSkillProfBtn(skillId);
                updateStatsAndSkills();
                return true;
            },
            addTraits(list) {
                let added = 0;
                (list || []).forEach(t => {
                    if (!t || !t.name) return;
                    if (traits.some(x => x.name === t.name)) return;
                    traits.push({
                        name: t.name, type: t.type || 'class', level: t.level || 0,
                        desc: Array.isArray(t.desc) ? t.desc.join('\n\n') : (t.desc || ''),
                        pinned: false
                    });
                    added++;
                });
                if (added) { setStore('dnd-traits', traits);  }
                return added;
            },
            /** map : { "1": 2, "2": 3 } — rang de sort → nombre d'emplacements.
             *  Une entrée peut aussi valoir { total, pacte } : c'est ainsi que le
             *  multiclassage marque la réserve de Magie de pacte, qui ne se
             *  confond pas avec les emplacements ordinaires. */
            /** L'état des emplacements, rang par rang : de quoi proposer un
             *  lancement sans que le module de lancement connaisse la fiche. */
            emplacements() {
                return spellSlotsData.map((d, i) => ({
                    rang: i + 1, total: d.total,
                    libres: Math.max(0, d.total - (d.used || []).filter(Boolean).length),
                    pacte: !!d.pacte
                })).filter(r => r.total > 0);
            },
            setSpellSlots(map) {
                if (!map) return 0;
                let touched = 0;
                Object.keys(map).forEach(rank => {
                    const i = parseInt(rank, 10) - 1;
                    if (i < 0 || i >= spellSlotsData.length) return;
                    const brut = map[rank];
                    const detail = (brut && typeof brut === 'object') ? brut : { total: brut };
                    const total = Math.max(0, Math.min(9, parseInt(detail.total, 10) || 0));
                    spellSlotsData[i].total = total;
                    if (detail.pacte !== undefined && !!detail.pacte !== !!spellSlotsData[i].pacte) {
                        spellSlotsData[i].pacte = !!detail.pacte;
                        // La magie de pacte revient aussi au repos court, dans les deux éditions.
                        spellSlotsData[i].regenMode = detail.pacte ? 'short_long' : 'long';
                    }
                    spellSlotsData[i].used = (spellSlotsData[i].used || []).slice(0, total);
                    while (spellSlotsData[i].used.length < total) spellSlotsData[i].used.push(false);
                    touched++;
                });
                if (touched) { setStore('dnd-spell-slots', spellSlotsData);  }
                return touched;
            },
            /** Armes du SRD -> module Attaques, complètes : dégâts, portée,
             *  propriétés, toucher calculé. Même forme que « Forger une arme ». */
            addSrdWeapons(list) {
                const PROP = (window.SRDAuto && window.SRDAuto.PROP_FR) || {};
                const DMG = (window.SRDAuto && window.SRDAuto.DMG_FR) || {};
                const portee = (w) => {
                    const bits = [];
                    if (w.range_m) {
                        if (w.weapon_range === 'Ranged') bits.push(`${w.range_m.normal} m${w.range_m.long ? '/' + w.range_m.long + ' m' : ''}`);
                        else if (w.range_m.normal && w.range_m.normal !== 1.5) bits.push(`allonge ${w.range_m.normal} m`);
                    }
                    if (w.throw_range_m) bits.push(`jet ${w.throw_range_m.normal} m${w.throw_range_m.long ? '/' + w.throw_range_m.long + ' m' : ''}`);
                    return bits.join(' · ');
                };
                let added = 0;
                (list || []).forEach(w => {
                    if (!w || !w.name || attacks.some(a => a.name === w.name)) return;
                    const props = Array.isArray(w.properties) ? w.properties : [];
                    attacks.push({
                        name: w.name, category: 'Général', rarity: w.rarity || '', mode: 'attack', bonus: '',
                        saveDC: '', saveAbility: '', range: portee(w), crit: 20,
                        props: props.filter(p => p !== 'versatile' || !w.versatile_damage).map(p => PROP[p] || p).join(', '),
                        dmg: (w.damage && w.damage.dice) || '',
                        dmgType: w.damage ? (DMG[w.damage.type] || w.damage.type || '') : '',
                        dmg2: w.versatile_damage || '', bonusDmg: '', bonusDmgType: '',
                        damages: [], abilities: [], masteries: [],
                        notes: '', desc: Array.isArray(w.desc) ? w.desc.join('\n\n') : (w.desc || ''),
                        reqAttune: false, isAttuned: false, pinned: false, equipped: true,
                        ammo: null, ammoMax: null, charges: null, chargesMax: null, recharge: 'none', rechargeDice: '',
                        autoAbility: w.damage ? 'auto' : 'manual',
                        wtype: props.includes('thrown') ? 'thrown' : (/ranged|distance/i.test(w.weapon_range || '') ? 'ranged' : 'melee'),
                        hitExtra: '', dmgExtra: '', noProf: false
                    });
                    added++;
                });
                if (added) { setStore('dnd-attacks', attacks);  }
                return added;
            },
            /** Objets complets -> sac : [{ name, qty, weight, value, desc }].
             *  Un objet déjà présent voit simplement sa quantité augmenter. */
            /** Pour le créateur d'objet : une arme, un objet (neuf, ou à la place de `index`). */
            ajouterArme(a) {
                attacks.push(Object.assign({ mode: 'attack', bonus: '', saveDC: '', saveAbility: '', bonusDmg: '', bonusDmgType: '', noProf: false }, a));
                setStore('dnd-attacks', attacks); 
            },
            remplacerArme(a, index) { attacks[index] = a; setStore('dnd-attacks', attacks);  },
            sauverObjet(it, index) {
                if (index != null && inventory[index]) inventory[index] = Object.assign({}, inventory[index], it);
                else inventory.push(it);
                setStore('dnd-inventory', inventory); 
            },
            onglets: (ou) => (ou === 'attaques' ? atkCategories : invCategories).slice(),
            /** Les bottes d'arme n'existent qu'en 5.5e. */
            bottes: () => edition2024() ? Object.entries(BOTTES).map(([id, b]) => ({ id, nom: b.nom, effet: b.effet })) : [],
            addItems(items) {
                let added = 0;
                (items || []).forEach(it => {
                    const name = String((it && it.name) || '').trim();
                    if (!name) return;
                    const qty = parseInt(it.qty, 10) || 1;
                    const same = inventory.find(i => i.name === name);
                    if (same) { same.qty = (parseInt(same.qty, 10) || 1) + qty; added++; return; }
                    inventory.push({
                        name, qty, weight: it.weight != null && it.weight !== '' ? it.weight : '-',
                        category: 'Général', pinned: false, value: it.value || '', desc: it.desc || ''
                    });
                    added++;
                });
                if (added) { setStore('dnd-inventory', inventory);  }
                return added;
            },
            /** { po: 15, pa: 3 } -> ajouté à la bourse, et consigné dans son
             *  historique (LOT 5.1) sous `libelle` (facultatif). */
            addCoins(map) {
                let touched = 0;
                Object.entries(map || {}).forEach(([k, n]) => {
                    const el = document.getElementById('coin-' + k);
                    const v = parseInt(n, 10) || 0;
                    if (!el || !v || !COIN_VALUE[k]) return;
                    el.value = (parseInt(el.value, 10) || 0) + v;
                    el.dispatchEvent(new Event('input', { bubbles: true }));
                    touched++;
                });
                return touched;
            },
            /** Sorts du SRD -> grimoire, préparés. Un sort déjà inscrit ne l'est pas deux fois. */
            addSrdSpells(entries) {
                let added = 0;
                (entries || []).forEach(s => {
                    if (!s || !window.srdSpellToSheet) return;
                    const f = window.srdSpellToSheet(s);
                    if (spells.some(x => window.SRD.fold(x.name || '') === window.SRD.fold(f.name))) return;
                    spells.push(Object.assign(f, { prepared: true, pinned: false }));
                    added++;
                });
                if (added) { setStore('dnd-spells', spells);  }
                return added;
            },
            /** Recalcule les totaux affichés (caractéristiques, compétences, magie,
             *  Perception passive, initiative, CA et Vitesse effectives) après un
             *  changement que le moteur voit mais que la fiche n'a pas saisi : un état,
             *  l'épuisement, l'édition, un effet actif, une forme. */
            refresh() { updateStatsAndSkills();  }
        };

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
        const levelInput = document.getElementById('char-level'); const profInput = document.getElementById('prof-bonus'); const initInput = document.getElementById('initiative');
        // La carte de l'accueil lit `dnd-character-list` : nom, niveau et classe y
        // sont recopiés dès la frappe. Sans ça, un personnage renommé hors ligne
        // gardait son ancien nom sur l'accueil jusqu'au retour du réseau.
        function syncCharMeta() {
            const lvl = parseInt(document.getElementById('char-level').value) || 1;
            const cls = document.getElementById('char-class').value || '';
            const nom = (document.getElementById('char-name')?.value || '').trim();
            const idx = charactersList.findIndex(c => c.id === ACTIVE_CHAR_ID);
            if(idx === -1) return;
            charactersList[idx].level = lvl;
            charactersList[idx].class = cls;
            if(nom) charactersList[idx].name = nom;
            DB.set('dnd-character-list', JSON.stringify(charactersList));
        }
        const charNameInput = document.getElementById('char-name');
        if(charNameInput) charNameInput.addEventListener('input', syncCharMeta);
        if(levelInput && profInput) { levelInput.addEventListener('input', () => { let lvl = parseInt(levelInput.value) || 1; let prof = Math.floor((lvl - 1) / 4) + 2; profInput.value = prof; setStore('dnd-sheet-prof-bonus', prof, false); updateStatsAndSkills(); syncCharMeta(); }); }
        // Édition manuelle du bonus de maîtrise : recalcul complet (compétences + stats magiques)
        if(profInput) { profInput.addEventListener('input', () => { updateStatsAndSkills(); }); }
        const classInput = document.getElementById('char-class'); if(classInput) { classInput.addEventListener('input', () => { syncCharMeta(); }); }

        // ---------- Multiclassage : la roue à côté du champ « Classe » ----------
        // Le module qui sait lire les tables de multiclassage (multiclasse.js)
        // ne se charge qu'au clic : une fiche à classe unique ne le paie jamais.
        // Ici on ne garde que le strict nécessaire — savoir s'il y a plusieurs
        // classes pour poser la pastille, sans rien calculer.
        function majPastilleClasses() {
            const groupe = classInput && classInput.closest('.class-group');
            if (!groupe) return;
            const l = getStore('dnd-classes');
            const plusieurs = Array.isArray(l) && l.length > 1;
            groupe.classList.toggle('is-multi', plusieurs);
            const pastille = groupe.querySelector('.class-multi');
            if (pastille) {
                pastille.classList.toggle('hidden', !plusieurs);
                if (plusieurs) pastille.title = l.map(c => `${c.nom} ${c.niveau}`).join(' / ');
            }
        }
        window.majPastilleClasses = majPastilleClasses;
        const btnClasses = document.getElementById('btn-classes');
        if (btnClasses) btnClasses.addEventListener('click', async () => {
            btnClasses.disabled = true;
            try {
                await window.charger('multiclasse');
                await window.Multiclasse.ouvrir();
            } catch (e) {
                console.error('[classes]', e);
                if (window.showAppToast) window.showAppToast('Le module des classes n’a pas pu se charger.', 'erreur');
            } finally { btnClasses.disabled = false; }
        });
        document.addEventListener('classes:change', majPastilleClasses);
        majPastilleClasses();

        const skillsMap = [{ id: 'str', name: 'Force', skills: [{id: 'save-str', name: 'Sauvegarde', type: 'save'}, {id: 'athletics', name: 'Athlétisme'}] }, { id: 'dex', name: 'Dextérité', skills: [{id: 'save-dex', name: 'Sauvegarde', type: 'save'}, {id: 'acrobatics', name: 'Acrobaties'}, {id: 'sleight', name: 'Escamotage'}, {id: 'stealth', name: 'Discrétion'}] }, { id: 'con', name: 'Constitution', skills: [{id: 'save-con', name: 'Sauvegarde', type: 'save'}] }, { id: 'int', name: 'Intelligence', skills: [{id: 'save-int', name: 'Sauvegarde', type: 'save'}, {id: 'arcana', name: 'Arcanes'}, {id: 'history', name: 'Histoire'}, {id: 'investigation', name: 'Investigation'}, {id: 'nature', name: 'Nature'}, {id: 'religion', name: 'Religion'}] }, { id: 'wis', name: 'Sagesse', skills: [{id: 'save-wis', name: 'Sauvegarde', type: 'save'}, {id: 'animal', name: 'Dressage'}, {id: 'insight', name: 'Intuition'}, {id: 'medicine', name: 'Médecine'}, {id: 'perception', name: 'Perception'}, {id: 'survival', name: 'Survie'}] }, { id: 'cha', name: 'Charisme', skills: [{id: 'save-cha', name: 'Sauvegarde', type: 'save'}, {id: 'deception', name: 'Tromperie'}, {id: 'intimidation', name: 'Intimidation'}, {id: 'performance', name: 'Représentation'}, {id: 'persuasion', name: 'Persuasion'}] }];
        const attributesContainer = document.getElementById('attributes-list');
        if(attributesContainer) {
            skillsMap.forEach(attr => {
                let skillsHTML = attr.skills.map(skill => `<div class="skill-row ${skill.type === 'save' ? 'saving-throw' : ''}"><button type="button" class="skill-prof-btn" id="profbtn-${skill.id}" data-stat="${attr.id}" data-skill="${skill.id}" title="Clic: maîtrise / Double-clic: expertise">○</button><input type="hidden" id="prof-${skill.id}" class="skill-prof" data-stat="${attr.id}" value="0"><span class="skill-mod" id="skill-val-${skill.id}">+0</span><label class="rollable" data-name="${skill.name}" data-target="skill-val-${skill.id}">${skill.name}</label></div>`).join('');
                attributesContainer.innerHTML += `<div class="attribute-block"><h3 class="rollable" data-name="${attr.name}" data-target="mod-${attr.id}">${attr.name}</h3><div class="stat-main-row"><div class="stat-score-circle"><input type="number" id="stat-${attr.id}" class="stat-score stat-score-input" value="8"></div><div class="stat-mod-box" id="mod-${attr.id}">-1</div></div><button class="stat-expand no-print" type="button" title="Voir sauvegardes et compétences">▾ Compétences</button><div class="nested-skills-list">${skillsHTML}</div></div>`;
            });
        }

        function getModifier(score) { return Math.floor((score - 10) / 2); }
        // Les totaux de la fiche viennent du moteur de calcul (calcul.js) : l'affichage,
        // les jets et « D'où vient ce chiffre ? » lisent la même somme de sources.
        function signedNum(n) { return n >= 0 ? `+${n}` : n; }
        function updateAutoMagicStats() {
            const abilityEl = document.getElementById('spellcasting-ability'); const profEl = document.getElementById('prof-bonus'); if(!abilityEl || !profEl) return;
            const mod = window.Calcul.valeur('mod-sorts'); if(!mod) return;   // aucune caractéristique d'incantation : les champs restent tels quels
            const dd = window.Calcul.valeur('dd-sorts').total; const atk = window.Calcul.valeur('attaque-sorts').total;
            document.getElementById('spell-modifier').value = signedNum(mod.total); document.getElementById('spell-save-dc').value = dd; document.getElementById('spell-attack-bonus').value = atk;
            setStore('dnd-sheet-spell-save-dc', dd, false); setStore('dnd-sheet-spell-attack-bonus', atk, false); setStore('dnd-sheet-spell-modifier', mod.total, false);
        }
        function updateSkillProfBtn(skillId) { const hiddenInput = document.getElementById('prof-' + skillId); const btn = document.getElementById('profbtn-' + skillId); if(!hiddenInput || !btn) return; const level = parseInt(hiddenInput.value) || 0; if(level === 0) { btn.textContent = '○'; btn.classList.remove('prof-active', 'exp-active'); btn.title = 'Clic : ajouter maîtrise'; } else if(level === 1) { btn.textContent = '●'; btn.classList.add('prof-active'); btn.classList.remove('exp-active'); btn.title = 'Maîtrise — clic : expertise'; } else { btn.textContent = '★'; btn.classList.remove('prof-active'); btn.classList.add('exp-active'); btn.title = 'Expertise — clic : retirer'; } }

        function updateStatsAndSkills() {
            const profEl = document.getElementById('prof-bonus'); if(!profEl) return;
            skillsMap.forEach(attr => {
                const statEl = document.getElementById(`stat-${attr.id}`); const modEl = document.getElementById(`mod-${attr.id}`); if(!statEl || !modEl) return;
                modEl.textContent = signedNum(window.Calcul.valeur('carac:' + attr.id).total);
                attr.skills.forEach(skill => {
                    const valEl = document.getElementById(`skill-val-${skill.id}`); if(!valEl) return;
                    const r = window.Calcul.valeur('competence:' + skill.id); if(!r) return;
                    valEl.textContent = signedNum(r.total);
                    valEl.classList.toggle('manual-bonus', r.manuel !== 0);
                    valEl.title = r.manuel !== 0 ? `Bonus manuel ${r.manuel > 0 ? '+' + r.manuel : r.manuel} inclus — clic pour modifier` : 'Clic : bonus manuel (ex : Touche-à-tout)';
                });
            });
            updateAutoMagicStats();
            updatePassivePerception();
            updateInitiative();
        }

        // Perception passive = 10 + modificateur total de Perception (mod. Sagesse + maîtrise + bonus manuel).
        // Auto par défaut ; devient MANUELLE dès que le joueur saisit une valeur (revient en auto si le champ est vidé).
        function updatePassivePerception() {
            const el = document.getElementById('passive-perception'); if(!el) return;
            if(getStore('dnd-sheet-passive-perception-auto', false) === 'false') return; // override manuel : on n'écrase pas
            const passive = window.Calcul.valeur('passif:perception');
            const val = passive ? passive.total : 10;
            if(String(el.value) !== String(val)) { el.value = val; setStore('dnd-sheet-passive-perception', val, false); }
        }
        const passivePercEl = document.getElementById('passive-perception');
        if(passivePercEl) {
            passivePercEl.addEventListener('input', () => {
                if(passivePercEl.value.trim() === '') { setStore('dnd-sheet-passive-perception-auto', 'true', false); updatePassivePerception(); }
                else setStore('dnd-sheet-passive-perception-auto', 'false', false);
            });
            passivePercEl.title = "Calculée automatiquement (10 + Perception). Saisis une valeur pour forcer manuellement ; vide le champ pour revenir en auto.";
        }

        // ---- Initiative : modificateur de DEX + bonus manuel conservé ----
        // Le champ affiche le TOTAL (c'est lui que l'export, l'impression et les
        // jets lisent, exactement comme avant). Ce qui dépasse le modificateur de
        // DEX est gardé à part, dans `dnd-sheet-initiative-bonus` : changer la DEX
        // recalcule le total sans effacer ce bonus.
        let initiativePrete = false;   // vrai une fois la fiche chargée (voir la migration plus bas)
        function detailInitiative(r) {
            return 'Initiative ' + window.Calcul.signe(r.total) + '\u2003' + window.Calcul.detail(r)
                 + '\nSaisis une autre valeur : l’écart devient un bonus manuel, gardé quand la DEX change.';
        }
        function updateInitiative() {
            if(!initInput || !initiativePrete) return;
            const r = window.Calcul.valeur('initiative'); if(!r) return;
            initInput.value = r.total;
            setStore('dnd-sheet-initiative', r.total, false);
            const txt = detailInitiative(r);
            initInput.title = txt;
            const lbl = document.querySelector('[data-target="initiative"]');
            if(lbl) lbl.title = txt;
        }
        const statDex = document.getElementById('stat-dex');
        if(statDex && initInput) { statDex.addEventListener('change', () => updateInitiative()); }
        // Saisie directe du total : l'écart avec le calcul devient le bonus manuel.
        if(initInput) initInput.addEventListener('input', () => {
            if(!initiativePrete) return;
            const total = parseInt(initInput.value, 10);
            if(isNaN(total)) return;                       // champ vide ou « - » en cours de frappe
            const r = window.Calcul.valeur('initiative');
            const auto = r ? r.total - (r.manuel || 0) : getModifier(parseInt(statDex?.value) || 10);
            setStore('dnd-sheet-initiative-bonus', total - auto, false);
            const apres = window.Calcul.valeur('initiative');
            if(apres) {
                const txt = detailInitiative(apres);
                initInput.title = txt;
                const lbl = document.querySelector('[data-target="initiative"]');
                if(lbl) lbl.title = txt;
            }
        });
        document.body.addEventListener('input', (e) => { if(e.target.classList.contains('stat-score')) updateStatsAndSkills(); });
        document.body.addEventListener('change', (e) => { if(e.target.classList.contains('stat-score')) updateStatsAndSkills(); });
        document.body.addEventListener('click', (e) => { const btn = e.target.closest('.skill-prof-btn'); if(!btn) return; const skillId = btn.dataset.skill; const hiddenInput = document.getElementById('prof-' + skillId); if(!hiddenInput) return; let level = (parseInt(hiddenInput.value) || 0) + 1; if(level > 2) level = 0; hiddenInput.value = level; setStore('dnd-sheet-prof-' + skillId, level, false); updateSkillProfBtn(skillId); updateStatsAndSkills(); });
        // Bonus manuel par compétence (demi-maîtrise « Touche-à-tout », objet magique...) :
        // additionné au calcul automatique, jamais écrasé par lui.
        const skillNameById = {}; skillsMap.forEach(attr => attr.skills.forEach(s => { skillNameById[s.id] = s.type === 'save' ? `${s.name} ${attr.name}` : s.name; }));
        document.body.addEventListener('click', (e) => { const span = e.target.closest('.skill-mod'); if(!span || !span.id || !span.id.startsWith('skill-val-')) return; const skillId = span.id.replace('skill-val-', ''); if(!(skillId in skillNameById)) return; const current = parseInt(getStore('dnd-sheet-skill-bonus-' + skillId, false)) || 0; window.Dialogue.demander({ titre: 'Bonus manuel', etiquette: `« ${skillNameById[skillId]} »`, message: 'Ajouté au calcul automatique (ex : 1 ou -2). Vide ou 0 pour le retirer.', type: 'number', valeur: current || '', placeholder: '0' }).then((raw) => { if(raw === null) return; const n = String(raw).trim() === '' ? 0 : parseInt(raw, 10); if(isNaN(n)) return; setStore('dnd-sheet-skill-bonus-' + skillId, n, false); updateStatsAndSkills(); }); });
        const spellCastingAbility = document.getElementById('spellcasting-ability'); if(spellCastingAbility) spellCastingAbility.addEventListener('change', () => { setStore('dnd-sheet-spellcasting-ability', spellCastingAbility.value, false); updateAutoMagicStats(); });

        // ===== EMPLACEMENTS DE SORTS =====
        // Un rang d'emplacements : combien, lesquels sont dépensés, comment ils
        // reviennent — et, nouveauté, s'il s'agit de la Magie de pacte. Ce
        // drapeau sert à deux choses : montrer que cette réserve est à part, et
        // ne pas la confondre avec les emplacements ordinaires quand le
        // multiclassage propose de les recalculer (multiclasse.js).
        function createDefaultSpellSlotLevel() { return { total: 0, used: [], regenMode: 'long', shortType: 'all', shortAmount: 1, longType: 'all', longAmount: 1, pacte: false }; }
        function normalizeSpellSlotsData(rawData) { return Array.from({length: 9}, (_, lvl) => { const base = createDefaultSpellSlotLevel(); const old = Array.isArray(rawData) ? rawData[lvl] : null; if(old && typeof old === 'object') { base.total = Math.max(0, Math.min(9, parseInt(old.total) || 0)); base.used = Array.isArray(old.used) ? old.used.slice(0, base.total).map(Boolean) : []; base.regenMode = old.regenMode || 'long'; base.shortType = old.shortType || 'all'; base.shortAmount = Math.max(1, parseInt(old.shortAmount) || 1); base.longType = old.longType || 'all'; base.longAmount = Math.max(1, parseInt(old.longAmount) || 1); base.pacte = !!old.pacte; } while(base.used.length < base.total) base.used.push(false); base.used = base.used.slice(0, base.total); return base; }); }
        let spellSlotsData = normalizeSpellSlotsData(getStore('dnd-spell-slots')); setStore('dnd-spell-slots', spellSlotsData);
        const COMP_STATS = [['for', 'FOR'], ['dex', 'DEX'], ['con', 'CON'], ['int', 'INT'], ['sag', 'SAG'], ['cha', 'CHA']];

        let companions = getStore('dnd-companions');
        if (!Array.isArray(companions)) {
            // Migration depuis l'ancien compagnon UNIQUE (comp-name / comp-ac / comp-hp / comp-notes)
            const oldName = getStore('dnd-sheet-comp-name', false);
            const oldAc = getStore('dnd-sheet-comp-ac', false);
            const oldHp = getStore('dnd-sheet-comp-hp', false);
            const oldNotes = getStore('dnd-sheet-comp-notes', false);
            companions = (oldName || oldAc || oldHp || oldNotes)
                ? [{ id: 'c' + Date.now(), name: oldName || '', ac: oldAc || '', hp: oldHp || '', notes: oldNotes || '' }]
                : [];
            setStore('dnd-companions', companions);
        }
        // Complète les fiches créées avant l'ajout des caracs / attaques / PV max.
        function normalizeCompanion(c) {
            if (!c.type) c.type = 'familier';
            if (c.hpMax == null || c.hpMax === '') c.hpMax = c.hp || '';
            if (c.hpTemp == null) c.hpTemp = '';
            if (c.speed == null) c.speed = '';
            if (c.init == null) c.init = '';
            if (!c.stats || typeof c.stats !== 'object') c.stats = {};
            COMP_STATS.forEach(([k]) => { if (c.stats[k] == null || c.stats[k] === '') c.stats[k] = 10; });
            if (!Array.isArray(c.attacks)) c.attacks = [];
            if (c.collapsed == null) c.collapsed = false;
            return c;
        }
        // On ne réécrit que si la normalisation a réellement enrichi une fiche,
        // pour éviter une écriture (et une synchro cloud) inutile à chaque chargement.
        const compBeforeNorm = JSON.stringify(companions);
        companions.forEach(normalizeCompanion);
        if (JSON.stringify(companions) !== compBeforeNorm) setStore('dnd-companions', companions);
        function spellResString(c) {
            if (!c) return '';
            let out = [c.v && 'V', c.s && 'S', c.m && 'M'].filter(Boolean).join(', ');
            if (c.m && c.mat) out += ' (' + c.mat + ')';
            return out;
        }

        let spells = getStore('dnd-spells') || [];

        // ==========================================
        // ARMES & ATTAQUES
        //
        // Une entrée peut être une simple attaque (nom + bonus + dégâts) ou un
        // objet magique complet : rareté, liaison, description, charges et
        // mode de recharge. Tous les champs ajoutés sont optionnels — une
        // attaque enregistrée avant cette version s'affiche à l'identique.
        //
        // Le clic sur le nom lance l'attaque ENTIÈRE (d20 + dégâts, dés
        // doublés sur un critique) ; les pastilles 🎯 et 💥 lancent chacune
        // leur moitié. Le d20 passe par le même moteur 3D que les jets de
        // caractéristique, avec le même repli aléatoire.
        // ==========================================
        let attacks = getStore('dnd-attacks') || [];  
        // « 1d8+3 » → « 2d8+3 » : un critique double les DÉS, jamais les bonus fixes.
        const doubleDice = (expr) => String(expr || '').replace(/(\d*)d(\d+)/gi, (_, n, f) => ((parseInt(n || '1', 10) || 1) * 2) + 'd' + f);
        const hasVal = (v) => v !== undefined && v !== null && String(v).trim() !== '';

        // ==========================================
        // BOTTES D'ARMES (règles 2024)
        //
        // Chaque arme du manuel 2024 porte UNE botte. Elle ne s'applique que si
        // le personnage a une aptitude qui la lui ouvre — c'est pourquoi elle
        // n'est jamais cochée d'office : on la propose, le joueur décide.
        //
        // Les noms français suivent ceux d'AideDD. Le tableau `masteries` en
        // accepte plusieurs : le manuel n'en donne qu'une par arme, mais une
        // arme magique ou maison peut en cumuler.
        // ==========================================
        const BOTTES = {
            coup_double:    { nom: 'Coup double',    en: 'Nick',   effet: "L'attaque supplémentaire de la propriété Légère se fait dans la même action d'Attaque." },
            ecorchure:      { nom: 'Écorchure',      en: 'Graze',  effet: "Si l'attaque rate, la cible subit quand même des dégâts égaux au modificateur de caractéristique." },
            enchainement:   { nom: 'Enchaînement',   en: 'Cleave', effet: "Après un coup réussi, attaque une seconde créature à portée." },
            ouverture:      { nom: 'Ouverture',      en: 'Vex',    effet: "Après un coup réussi, avantage au prochain jet d'attaque contre cette créature." },
            poussee:        { nom: 'Poussée',        en: 'Push',   effet: "Repousse la créature touchée jusqu'à 3 mètres en ligne droite." },
            ralentissement: { nom: 'Ralentissement', en: 'Slow',   effet: "Réduit la Vitesse de la créature touchée de 3 mètres." },
            renversement:   { nom: 'Renversement',   en: 'Topple', effet: "La créature touchée fait un jet de sauvegarde ou tombe à terre." },
            sape:           { nom: 'Sape',           en: 'Sap',    effet: "La créature touchée a un désavantage à son prochain jet d'attaque." }
        };

        /** Les bottes portées par une arme, filtrées de ce qui n'existe pas. */
        const bottesDe = (atk) => (Array.isArray(atk && atk.masteries) ? atk.masteries : []).filter(k => BOTTES[k]);

        // ---------- Dégâts additionnels et capacités, en nombre libre ----------
        // Une arme ne portait qu'UN type de dégâts bonus (bonusDmg/bonusDmgType).
        // Elle en porte maintenant autant qu'on veut, dans `damages`. Les armes
        // enregistrées avant cette version n'ont pas ce tableau : on les lit
        // comme une liste d'un seul élément, et rien de ce qui existe ne bouge.
        const extraDamages = (atk) => {
            if (Array.isArray(atk.damages) && atk.damages.length) {
                return atk.damages.filter(d => d && hasVal(d.dice));
            }
            return hasVal(atk.bonusDmg) ? [{ dice: atk.bonusDmg, type: atk.bonusDmgType || '' }] : [];
        };
        /** Les capacités d'un objet magique : nom, effet, et des charges à soi. */
        const weaponPowers = (atk) => (Array.isArray(atk.abilities) ? atk.abilities : [])
            .filter(a => a && hasVal(a.name));
        /** Une arme est « magique » dès qu'elle en a l'un des signes. */
        const isMagicWeapon = (atk) => hasVal(atk.rarity) || !!atk.reqAttune
            || weaponPowers(atk).length > 0 || extraDamages(atk).length > 0;
        /** Bonus au toucher calculé, ou null si l'arme est en saisie manuelle. */
        function autoHitBonus(atk) { const r = window.Calcul.arme(atk); return r && r.toucher ? r.toucher.total : null; }
        /** Modificateur de dégâts ajouté aux dés, ou null en manuel. */
        function autoDmgMod(atk) { const r = window.Calcul.arme(atk); return r && r.degats ? r.degats.total : null; }
        /** Le bonus affiché et joué : calculé si l'auto est actif, sinon la saisie. */
        function hitBonusOf(atk) {
            const auto = autoHitBonus(atk);
            return auto === null ? atk.bonus : (auto >= 0 ? '+' + auto : String(auto));
        }
        /** « 1d8 » + modificateur de carac → « 1d8+3 ». En manuel, l'expression telle quelle. */
        function damageExprOf(atk, versatile) {
            const base = (versatile && hasVal(atk.dmg2)) ? atk.dmg2 : atk.dmg;
            const mod = autoDmgMod(atk);
            if (mod === null || !hasVal(base)) return base;
            // Une expression qui porte déjà un modificateur fixe n'est pas retouchée.
            if (/[+-]\s*\d+\s*$/.test(String(base))) return base;
            if (mod === 0) return base;
            return String(base) + (mod > 0 ? '+' + mod : mod);
        }

        // ---------- Pour la carte de héros (hero-card.js) ----------
        // Lecture seule. Le calcul du toucher et des dégâts vit dans cette
        // fermeture : la carte affiche donc exactement ce que la fiche joue.
        window.HeroCardArmes = () => attacks.map((a, i) => ({
            i, nom: a.name || '', magique: isMagicWeapon(a), rarete: a.rarity || '',
            toucher: a.mode === 'save' ? 'DD ' + (a.saveDC || a.bonus || '—') : (hitBonusOf(a) || ''),
            degats: damageExprOf(a, !!a.twoHanded && hasVal(a.dmg2)) || '', type: a.dmgType || '',
            extras: extraDamages(a).map(x => (x.dice + ' ' + (x.type || '')).trim()),
            bottes: bottesDe(a).map(k => BOTTES[k].nom),
            pinned: !!a.pinned, equipped: !!a.equipped
        }));
        window.HeroCardAvatar = () => getStore('dnd-avatar', false);

        // ==========================================
        // SAC À DOS
        //
        // Un objet peut rester une simple ligne (nom, quantité, poids) ou
        // devenir un objet magique complet : rareté, valeur, liaison,
        // description dépliable, charges et recharge au repos. La ligne
        // d'ajout rapide en haut du module ne demande toujours que le nom ;
        // le reste se remplit dans la fiche de l'objet (✎), ou tout seul
        // depuis le SRD et le contenu personnel via l'autocomplétion.
        // ==========================================
        let inventory = getStore('dnd-inventory') || [];    
        // Le sac vu par bourse.js : achat, vente et leur annulation.
        window.SheetSac = {
            liste: () => inventory,
            enregistrer() { setStore('dnd-inventory', inventory);  }
        };

        const crudIgnoredPrefixes = ['new-', 'edit-', 'qa-', 'inv-name', 'inv-qty', 'inv-weight', 'inv-category', 'init-add', 'macro-', 'input-custom', 'pay-amount', 'new-atk', 'new-spell', 'new-ability', 'new-journal', 'new-trait', 'rest-hd-to-roll', 'hp-quick'];

        let traits = getStore('dnd-traits') || []; 
        let abilities = getStore('dnd-abilities') || [];
        function escAb(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

        /** La valeur du dé d'une colonne au niveau atteint dans cette classe. */
        function abDeDeColonne(cls, col, niveau) {
            const lignes = (cls.levels || []).filter(r => Number(r.level) <= niveau);
            let valeur = '';
            lignes.forEach(r => {
                const v = col.champ === 'class_specific' ? (r.class_specific || {})[col.colonne] : r[col.colonne];
                if (v != null && /^\d*d\d+$/.test(String(v))) valeur = String(v);
            });
            // « d6 » seul veut dire un dé : on l'écrit « 1d6 » pour le lanceur.
            return valeur ? valeur.replace(/^d/, '1d') : '';
        }

        /** Remet à jour les dés qui suivent une table. Silencieuse : elle n'écrit
         *  que si quelque chose a réellement changé (pas de synchro inutile). */
        async function majDesAutos() {
            const autos = abilities.filter(a => a && a.deAuto && a.deAuto.colonne);
            if (!autos.length) return false;
            let cat = [];
            try { cat = await window.SRD.category('classes'); } catch (e) { return false; }
            let classes = [];
            try { await window.charger('multiclasse'); classes = window.Multiclasse.liste(); } catch (e) { classes = []; }
            let bouge = false;
            autos.forEach(ab => {
                const cls = cat.find(c => c.id === ab.deAuto.classeId);
                if (!cls) return;
                const entree = classes.find(c => c.id === ab.deAuto.classeId);
                const niveau = entree ? entree.niveau : (parseInt(document.getElementById('char-level')?.value, 10) || 1);
                const de = abDeDeColonne(cls, ab.deAuto, niveau);
                if (de && de !== ab.de) { ab.de = de; bouge = true; }
            });
            if (bouge) { setStore('dnd-abilities', abilities);   }
            return bouge;
        }
        document.addEventListener('classes:change', () => { majDesAutos(); });
        // Compatibilité : l'ancien rendu appelait deleteMacro(i) depuis un attribut onclick.

        // ===== BOURSE : valeurs en cuivre, conversion optimale, payer / ajouter =====
        // 1 pa = 10 pc | 1 pe = 50 pc | 1 po = 100 pc | 1 pp = 1000 pc
        const COIN_VALUE = { pc: 1, pa: 10, pe: 50, po: 100, pp: 1000 };

        function initGlobalSave() {
            const allSimpleInputs = document.querySelectorAll('#app-screen input:not(.slot-total-input):not(#avatar-file-input):not(#bg-file-input):not(.color-picker):not([type="radio"]):not([type="file"]):not(#pay-amount-val):not(#calc-display):not(#new-trait-pinned):not(#global-search-input), #app-screen textarea:not(#new-trait-desc), #app-screen select:not(#hd-size):not(#layout-selector):not(#pay-amount-type):not(#traits-sort-select):not(#new-trait-type):not(#inv-category):not(#edit-inv-category):not(#new-atk-category)');
            allSimpleInputs.forEach(input => {
                if(!input.id || crudIgnoredPrefixes.some(pref => input.id.startsWith(pref))) return;
                if (input.type === 'checkbox') {
                    const saved = getStore('dnd-sheet-'+input.id, false); if (saved !== null) input.checked = (saved === 'true');
                    input.addEventListener('change', () => { 
                        setStore('dnd-sheet-'+input.id, input.checked, false); 
                        updateStatsAndSkills(); 
                        if(input.id.startsWith('cond-')) updateStatusEffects();
                    });
                } else {
                    const savedValue = getStore('dnd-sheet-'+input.id, false); if (savedValue !== null) input.value = savedValue;
                    input.addEventListener('input', () => { setStore('dnd-sheet-'+input.id, input.value, false); if(input.id === 'hp-current' || input.id === 'hp-max' || input.id === 'hp-temp') {} });
                }
            });
            const hdSizeInput = document.getElementById('hd-size'); const savedHdSize = getStore('dnd-sheet-hd-size', false); if(savedHdSize !== null && hdSizeInput) hdSizeInput.value = savedHdSize; 
            if(hdSizeInput) hdSizeInput.addEventListener('change', () => setStore('dnd-sheet-hd-size', hdSizeInput.value, false));
             
        }

        function initSkillProfSave() {
            document.querySelectorAll('.skill-prof').forEach(input => { const skillId = input.id.replace('prof-', ''); const saved = getStore('dnd-sheet-' + input.id, false); if(saved !== null) { input.value = parseInt(saved) || 0; } updateSkillProfBtn(skillId); });
            document.querySelectorAll('#prof-armor-light, #prof-armor-med, #prof-armor-heavy, #prof-armor-shield, #prof-weapon-simple, #prof-weapon-martial, #prof-weapon-other').forEach(input => { const saved = getStore('dnd-sheet-'+input.id, false); if (saved !== null) input.checked = (saved === 'true'); input.addEventListener('change', () => { setStore('dnd-sheet-'+input.id, input.checked, false); updateStatsAndSkills(); }); });
        }

        initSkillProfSave(); initGlobalSave();     
        // Bonus de maîtrise : auto-calculé depuis le niveau UNIQUEMENT s'il n'a jamais été saisi
        // (même logique que l'initiative ci-dessous — une valeur éditée à la main survit au rechargement ;
        //  changer le Niveau recalcule toujours, via le listener plus haut).
        if(levelInput && getStore('dnd-sheet-prof-bonus', false) === null) { const prof = Math.floor(((parseInt(levelInput.value) || 1) - 1) / 4) + 2; const pInp = document.getElementById('prof-bonus'); if(pInp) pInp.value = prof; }
        if(spellCastingAbility) spellCastingAbility.value = getStore('dnd-sheet-spellcasting-ability', false) || "";
        
         updateStatsAndSkills();         updateStatusEffects();   

        // ---------- Lier les capacités à leurs traits ----------
        // Une fiche d'avant a souvent le même nom des deux côtés : « Rage » dans
        // « Capacités limitées » ET dans « Capacités ». On propose de les relier —
        // une seule fois, et seulement si le joueur le veut. Rien n'est fait dans
        // son dos, et la réponse est retenue pour ne plus jamais redemander.
        async function proposerLiaisons() {
            if (getStore('dnd-liaisons-proposees', false)) return;
            const paires = abilities
                .map((ab, i) => ({ ab, i, trait: traits.find(t => t.name === ab.name) }))
                .filter(p => p.trait && !p.ab.trait);
            if (!paires.length) return;
            setStore('dnd-liaisons-proposees', '1', false);   // on ne redemande pas, quelle que soit la réponse
            const noms = paires.map(p => '« ' + p.ab.name + ' »').join(', ');
            const ok = await window.Dialogue.confirmer({
                titre: paires.length > 1 ? 'Relier ces capacités à leurs traits ?' : 'Relier cette capacité à son trait ?',
                icone: '🔗', confirmer: 'Relier', annuler: 'Non merci',
                message: `${noms} ${paires.length > 1 ? 'existent' : 'existe'} des deux côtés : dans « Capacités limitées » et dans « Capacités ».\n\n`
                    + 'En les reliant, la ligne du trait affichera ses charges et un bouton « Utiliser ». Tu pourras défaire ce lien à tout moment dans ⚙️ Gérer.'
            });
            if (!ok) return;
            paires.forEach(p => { abilities[p.i].trait = p.trait.name; });
            setStore('dnd-abilities', abilities);
             
            if (window.showAppToast) window.showAppToast(`🔗 ${paires.length} capacité${paires.length > 1 ? 's reliées' : ' reliée'}.`, 'reussite');
        }
        // Après le premier affichage : la proposition ne retarde pas l'ouverture.
        setTimeout(() => { proposerLiaisons(); majDesAutos(); }, 1200);

        // ===== EFFETS ACTIFS ET FORMES (LOT 4.8, 4.9) =====
        // Les modules arrivent à la demande : au clic sur « ✦ Effet », ou tout de suite
        // si la fiche porte déjà un effet ou une forme — le moteur de calcul doit les
        // compter dès l'ouverture.
        function chargerEffets() { return window.charger ? window.charger('effets-actifs') : Promise.reject(new Error('charger.js absent')); }
        if ((getStore('dnd-effets-actifs') || []).length || getStore('dnd-forme-active')) {
            chargerEffets().then(() => (getStore('dnd-forme-active') ? window.charger('formes') : null))
                .catch((err) => console.warn('[effets]', err));
        }

        // ===== VIGNETTE DE LA CARTE DE HÉROS, POUR L'ACCUEIL (LOT 6.3) =====
        // L'accueil ne charge pas l'atelier : il montre un petit aperçu, peint
        // ici quand la fiche est au repos, et rangé dans le coffre de l'appareil.
        // L'atelier se charge à la demande (LOT 10) : on ne le fait venir que si la
        // vignette rangée ne correspond plus à la fiche (style, nom, niveau, portrait…).
        function signatureVignette() {
            const avatar = String(getStore('dnd-avatar', false) || '');
            let h = 2166136261;
            for (let i = 0; i < avatar.length; i += 61) { h ^= avatar.charCodeAt(i); h = Math.imul(h, 16777619); }
            let cadre = '';
            try { cadre = localStorage.getItem('dnd-frame-portrait') || ''; } catch (e) {}
            const champ = (id) => (document.getElementById(id) || {}).value || '';
            return [getStore('dnd-hero-style', false) || '', getStore('dnd-hero-devise', false) || '', getStore('dnd-hero-arme', false) || '',
                champ('char-name'), champ('char-class'), champ('char-level'), cadre, avatar.length, h >>> 0].join('|');
        }
        function rafraichirVignette(force) {
            if (!window.charger) return;
            const id = ACTIVE_CHAR_ID;
            // Sans style choisi, l'accueil montre le portrait : aucune vignette à peindre.
            if (!getStore('dnd-hero-style', false)) return;
            const sig = signatureVignette();
            window.charger('coffre')
                .then(() => (force === true ? null : window.Coffre.lire('vignettes', id).catch(() => null)))
                .then(rangee => {
                    if (rangee && rangee.decor && rangee.sig === sig) return null;
                    // L'accueil montre le STYLE de la carte (décor et portrait), jamais la carte elle-même.
                    return window.charger('carte-heros')
                        .then(() => window.HeroCard.vignette({ decor: true }))
                        .then(v => (v ? window.Coffre.ecrire('vignettes', id, Object.assign(v, { sig })) : null));
                })
                .catch(() => {});
        }
        const auRepos = (fn) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 5000 }) : setTimeout(fn, 200));
        setTimeout(() => auRepos(rafraichirVignette), 3000);
        document.addEventListener('carte:exportee', () => rafraichirVignette(true));
        document.addEventListener('carte:fermee', () => rafraichirVignette(true));
        
        // Migration sans perte : les fiches d'avant ne connaissent que le TOTAL
        // d'initiative. On en déduit la part manuelle (total − modificateur de DEX).
        // Le nombre affiché ne bouge pas d'un point ; il devient simplement
        // recalculable quand la DEX change.
        if(getStore('dnd-sheet-initiative-bonus', false) === null) {
            const dexMod = getModifier(parseInt(document.getElementById('stat-dex')?.value) || 10);
            const savedInit = getStore('dnd-sheet-initiative', false);
            const total = savedInit === null ? dexMod : (parseInt(savedInit, 10) || 0);
            setStore('dnd-sheet-initiative-bonus', total - dexMod, false);
        }
        initiativePrete = true;
        updateInitiative();
        if(document.getElementById('btn-export-pdf')) document.getElementById('btn-export-pdf').addEventListener('click', async () => {
            // La fiche dessinée (print-sheet.js). La fenêtre montre un aperçu et demande
            // ce qu'on veut sur le papier : y renoncer n'imprime rien.
            // Repli = impression classique du site (hors-ligne / erreur).
            if (window.PrintSheet) {
                try {
                    const ok = window.PrintSheet.demander ? await window.PrintSheet.demander() : await window.PrintSheet.print();
                    if (ok !== false) return;
                } catch (e) { console.warn('[impression] repli sur la page du site', e); }
            }
            window.print();
        });
        // Cartes de sorts à imprimer (LOT 7.2) : le module se charge au premier clic.
        document.getElementById('btn-cartes-sorts')?.addEventListener('click', () => {
            window.charger('cartes-sorts').then(() => window.CartesSorts.ouvrir())
                .catch(err => window.showAppToast('⚠️ ' + err.message, 'erreur'));
        });

        // (L'ancien gestionnaire de raccourcis + son affichage dans le menu ☰ ont été supprimés
        //  le 14 juil. 2026 : il faisait doublon avec l'éditeur unique — voir PLAYER_SC_ACTIONS.)
    }
});
