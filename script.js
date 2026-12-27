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
    // 2. ÉCOUTEURS GLOBAUX INDÉPENDANTS
    // ==========================================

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

    // --- Mode nuit : clair, sombre ou auto ---
    // Posé avant le premier affichage par le script de démarrage (index.html,
    // window.Demarrage), qui suit aussi l'appareil en mode auto. Les commandes du
    // menu ☰ vivent dans confort.js, chargé à l'ouverture du menu.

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


    if(!ACTIVE_CHAR_ID) { 
        if(homeScreen) homeScreen.classList.remove('hidden'); if(appScreen) appScreen.classList.add('hidden'); 
        window.demarrerAccueil(DB, { get liste() { return charactersList; }, set liste(l) { charactersList = l; } });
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


        // La montée de niveau vit dans le dossier niveau/, chargé à ce moment-là.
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
            btnLevelUp.disabled = true;
            try {
                await window.charger('niveau');
                await window.Niveau.ouvrir(lvl, { setStore, getModifier, updateStatsAndSkills, spellSlotsData, spells, traits });
            } catch (e) {
                console.error('[montée de niveau]', e);
                if (window.showAppToast) window.showAppToast('Impossible de préparer la montée de niveau.', '#c0392b');
            } finally {
                btnLevelUp.disabled = false;
            }
        });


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
                    if (t.aChoisir) traits[traits.length - 1].aChoisir = true;      // la fiche demandera ce que ce don laisse choisir (fiche/dons.js)
                    if (t.neuf) Object.assign(traits[traits.length - 1], { neuf: true, ...(t.option ? { auto: { mis: {}, option: t.option } } : {}) });      // un trait d’espèce : la fiche remplit ce qu’il donne (fiche/regler.js)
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
            bottes: () => edition2024() ? Object.entries(BOTTES).map(([id, b]) => ({ id, nom: b.nom, effet: b.effet }))
                .concat(window.SRD.homebrew.list('masteries').map(b => ({ id: b.id, nom: b.name, effet: (b.desc || [])[0] || '' }))) : [],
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

        const skillsMap = [{ id: 'str', name: 'Force', skills: [{id: 'save-str', name: 'Sauvegarde', type: 'save'}, {id: 'athletics', name: 'Athlétisme'}] }, { id: 'dex', name: 'Dextérité', skills: [{id: 'save-dex', name: 'Sauvegarde', type: 'save'}, {id: 'acrobatics', name: 'Acrobaties'}, {id: 'sleight', name: 'Escamotage'}, {id: 'stealth', name: 'Discrétion'}] }, { id: 'con', name: 'Constitution', skills: [{id: 'save-con', name: 'Sauvegarde', type: 'save'}] }, { id: 'int', name: 'Intelligence', skills: [{id: 'save-int', name: 'Sauvegarde', type: 'save'}, {id: 'arcana', name: 'Arcanes'}, {id: 'history', name: 'Histoire'}, {id: 'investigation', name: 'Investigation'}, {id: 'nature', name: 'Nature'}, {id: 'religion', name: 'Religion'}] }, { id: 'wis', name: 'Sagesse', skills: [{id: 'save-wis', name: 'Sauvegarde', type: 'save'}, {id: 'animal', name: 'Dressage'}, {id: 'insight', name: 'Intuition'}, {id: 'medicine', name: 'Médecine'}, {id: 'perception', name: 'Perception'}, {id: 'survival', name: 'Survie'}] }, { id: 'cha', name: 'Charisme', skills: [{id: 'save-cha', name: 'Sauvegarde', type: 'save'}, {id: 'deception', name: 'Tromperie'}, {id: 'intimidation', name: 'Intimidation'}, {id: 'performance', name: 'Représentation'}, {id: 'persuasion', name: 'Persuasion'}] }];
        const attributesContainer = document.getElementById('attributes-list');
        if(attributesContainer) {
            skillsMap.forEach(attr => {
                const lignes = attr.skills.map(s => `<input type="hidden" id="prof-${s.id}" class="skill-prof" data-stat="${attr.id}" value="0"><span id="skill-val-${s.id}" data-name="${s.name}" data-target="skill-val-${s.id}">+0</span>`).join('');
                attributesContainer.innerHTML += `<input type="number" id="stat-${attr.id}" class="stat-score" value="8"><span id="mod-${attr.id}">-1</span>${lignes}`;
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

        function updateStatsAndSkills() {
            const profEl = document.getElementById('prof-bonus'); if(!profEl) return;
            skillsMap.forEach(attr => {
                const statEl = document.getElementById(`stat-${attr.id}`); const modEl = document.getElementById(`mod-${attr.id}`); if(!statEl || !modEl) return;
                modEl.textContent = signedNum(window.Calcul.valeur('carac:' + attr.id).total);
                attr.skills.forEach(skill => {
                    const valEl = document.getElementById(`skill-val-${skill.id}`); if(!valEl) return;
                    const r = window.Calcul.valeur('competence:' + skill.id); if(!r) return;
                    valEl.textContent = signedNum(r.total);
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

        const crudIgnoredPrefixes = ['new-', 'edit-', 'qa-', 'inv-name', 'inv-qty', 'inv-weight', 'inv-category', 'init-add', 'macro-', 'input-custom', 'pay-amount', 'new-atk', 'new-spell', 'new-ability', 'new-journal', 'new-trait', 'rest-hd-to-roll', 'hp-quick'];

        let traits = getStore('dnd-traits') || []; 
        let abilities = getStore('dnd-abilities') || [];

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
                    });
                } else {
                    const savedValue = getStore('dnd-sheet-'+input.id, false); if (savedValue !== null) input.value = savedValue;
                    input.addEventListener('input', () => { setStore('dnd-sheet-'+input.id, input.value, false); });
                }
            });
            const hdSizeInput = document.getElementById('hd-size'); const savedHdSize = getStore('dnd-sheet-hd-size', false); if(savedHdSize !== null && hdSizeInput) hdSizeInput.value = savedHdSize; 
            if(hdSizeInput) hdSizeInput.addEventListener('change', () => setStore('dnd-sheet-hd-size', hdSizeInput.value, false));
             
        }

        function initSkillProfSave() {
            document.querySelectorAll('.skill-prof').forEach(input => { const saved = getStore('dnd-sheet-' + input.id, false); if(saved !== null) { input.value = parseInt(saved) || 0; } });
            document.querySelectorAll('#prof-armor-light, #prof-armor-med, #prof-armor-heavy, #prof-armor-shield, #prof-weapon-simple, #prof-weapon-martial, #prof-weapon-other').forEach(input => { const saved = getStore('dnd-sheet-'+input.id, false); if (saved !== null) input.checked = (saved === 'true'); input.addEventListener('change', () => { setStore('dnd-sheet-'+input.id, input.checked, false); updateStatsAndSkills(); }); });
        }

        initSkillProfSave(); initGlobalSave();     
        // Bonus de maîtrise : auto-calculé depuis le niveau UNIQUEMENT s'il n'a jamais été saisi
        // (même logique que l'initiative ci-dessous — une valeur éditée à la main survit au rechargement ;
        //  changer le Niveau recalcule toujours, via le listener plus haut).
        if(levelInput && getStore('dnd-sheet-prof-bonus', false) === null) { const prof = Math.floor(((parseInt(levelInput.value) || 1) - 1) / 4) + 2; const pInp = document.getElementById('prof-bonus'); if(pInp) pInp.value = prof; }
        if(spellCastingAbility) spellCastingAbility.value = getStore('dnd-sheet-spellcasting-ability', false) || "";
        
         updateStatsAndSkills();

        // Après le premier affichage, pour ne pas retarder l'ouverture.
        setTimeout(majDesAutos, 1200);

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
    }
});
