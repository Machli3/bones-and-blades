// =====================================================
// contenu-compte.js : « Mon contenu » te suit d'un appareil à l'autre
//
// Le contenu vit dans le navigateur (srd-data.js, clé « dnd-homebrew »). Ce
// fichier en garde une copie sur le compte, une ligne par création, et ramène
// ce qui a été fait ailleurs. Sans compte ou sans réseau, rien ne change.
//
//   · On ramène AVANT d'envoyer : un appareil en retard n'écrase rien.
//   · La même création modifiée à deux endroits : les deux sont gardées.
//   · Une suppression voyage aussi : la ligne reste, marquée « supprimée ».
//   · Un autre compte sur le même navigateur : chacun retrouve le sien.
//
// La base vérifie les droits (docs/base-1-personnages.sql).
// =====================================================
(function () {
    'use strict';

    const CONTENU = 'dnd-homebrew', SUIVI = 'bb-contenu-suivi', A_PART = 'bb-contenu-de_', TABLE = 'homebrew_entries';
    let enCours = null, minuteur = null, panne = false, jEcris = false, dernier = 0;
    let compte = null, ferme = false;       // qui est connecté ; ferme : on est en train de se déconnecter

    const hb = () => window.SRD && window.SRD.homebrew;
    const moi = () => (ferme ? null : compte);
    const lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
    const cle = (type, id) => type + '/' + id;

    /** Le suivi : pour chaque création, l'empreinte et la date de ce que le compte connaît. */
    const suivi = () => { const s = lire(SUIVI); return s && s.uid && s.vu ? s : null; };
    const noter = (s) => localStorage.setItem(SUIVI, JSON.stringify(s));

    /** Une empreinte qui ignore l'ordre des champs : la base les range à sa façon. */
    function ordonner(o) {
        if (Array.isArray(o)) return o.map(ordonner);
        if (o && typeof o === 'object') return Object.fromEntries(Object.keys(o).sort().map(k => [k, ordonner(o[k])]));
        return o;
    }
    function empreinte(o) {
        const t = JSON.stringify(ordonner(o));
        let a = 5381, b = 52711;
        for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = ((a * 33) ^ c) >>> 0; b = ((b * 31) ^ c) >>> 0; }
        return t.length + ':' + a.toString(36) + b.toString(36);
    }
    /** La base refuse le caractère nul, qu'un texte collé peut contenir. */
    const propre = (o) => JSON.parse(JSON.stringify(o).replace(/\\u0000/g, ''));

    /** Ce qui est VRAIMENT enregistré ici, même si une autre fenêtre vient de l'écrire. */
    function ici() {
        const brut = lire(CONTENU) || {}, carte = new Map();
        hb().TYPES.forEach(t => (Array.isArray(brut[t.id]) ? brut[t.id] : []).forEach(e => {
            if (e && e.id && e.name) carte.set(cle(t.id, e.id), { type: t.id, id: String(e.id), entree: propre(e) });
        }));
        return carte;
    }

    /** Le contenu de cet appareil est-il à moi ? Sinon on le met de côté. Puis on ressort le mien, s'il attendait. */
    function prendreLaPlace(uid) {
        const s = suivi(), change = s && s.uid !== uid, garde = lire(A_PART + uid);
        if (change) {
            const contenu = localStorage.getItem(CONTENU);
            if (contenu) localStorage.setItem(A_PART + s.uid, JSON.stringify({ contenu, suivi: s }));
            localStorage.removeItem(CONTENU);
            localStorage.removeItem(SUIVI);
        }
        if (garde) {
            // Ce qui a été créé ici entre-temps, sans compte ou par moi, s'ajoute à ce qui attendait.
            const mien = JSON.parse(garde.contenu), present = lire(CONTENU) || {};
            Object.keys(present).forEach(type => {
                if (!Array.isArray(present[type])) return;
                const noms = new Set(present[type].map(e => e && e.id));
                mien[type] = [...(mien[type] || []).filter(e => e && !noms.has(e.id)), ...present[type]];
            });
            localStorage.setItem(CONTENU, JSON.stringify(mien));
            if (!suivi()) noter(garde.suivi);
            localStorage.removeItem(A_PART + uid);
        }
        if (change || garde) {
            jEcris = true;
            try { hb().relire(); } finally { jEcris = false; }
        }
        // Mémoire du navigateur vidée : ce qui manque n'a pas été supprimé, il faut le ramener.
        const a = suivi();
        return a && localStorage.getItem(CONTENU) !== null ? a : { uid, vu: {} };
    }

    // ---------- Ramener ----------
    async function pages(demande) {
        const tout = [];
        for (let n = 0; ; n += 1000) {
            const { data, error } = await demande().order('type').order('entry_id').range(n, n + 999);
            if (error) throw error;
            tout.push(...data);
            if (data.length < 1000) return tout;
        }
    }

    async function ramener(sb, uid, s) {
        const lignes = await pages(() => sb.from(TABLE).select('type, entry_id, deleted, updated_at').eq('user_id', uid));
        const neuves = lignes.filter(l => (s.vu[cle(l.type, l.entry_id)] || {}).date !== l.updated_at);
        if (!neuves.length) return 0;

        const contenus = new Map(), ids = [...new Set(neuves.filter(l => !l.deleted).map(l => l.entry_id))];
        for (let n = 0; n < ids.length; n += 50) {
            (await pages(() => sb.from(TABLE).select('type, entry_id, data, updated_at').eq('user_id', uid).eq('deleted', false).in('entry_id', ids.slice(n, n + 50))))
                .forEach(l => contenus.set(cle(l.type, l.entry_id), l));
        }
        if (moi() !== uid) throw new Error('compte changé');

        const local = ici(), changements = [], vu = { ...s.vu };
        neuves.forEach(l => {
            const k = cle(l.type, l.entry_id), mien = local.get(k), connu = s.vu[k];
            const touche = !!mien && (!connu || empreinte(mien.entree) !== connu.trace);        // modifié ici, pas encore envoyé
            if (l.deleted) {
                vu[k] = { trace: null, date: l.updated_at };
                if (mien && !touche) changements.push({ type: l.type, id: l.entry_id, entree: null });
                return;
            }
            const venu = contenus.get(k);
            if (!venu || !venu.data || !venu.data.name) return;                                  // changé entre deux lectures : au prochain tour
            const trace = empreinte(venu.data);
            vu[k] = { trace, date: venu.updated_at };
            if (mien && empreinte(mien.entree) === trace) return;
            if (touche) changements.push({ type: l.type, id: null, entree: { ...venu.data, id: null, name: venu.data.name + ' (autre appareil)' } });
            else changements.push({ type: l.type, id: l.entry_id, entree: { ...venu.data, id: l.entry_id } });
        });
        if (changements.length) {
            jEcris = true;
            try { hb().relire(true); hb().appliquer(changements); } finally { jEcris = false; }
        }
        s.vu = vu;
        noter(s);
        return changements.length;
    }

    // ---------- Envoyer ----------
    async function envoyer(sb, uid, s) {
        const local = ici(), lignes = [];
        local.forEach((x, k) => {
            const trace = empreinte(x.entree);
            if (!s.vu[k] || s.vu[k].trace !== trace) lignes.push({ k, trace, ligne: { user_id: uid, type: x.type, entry_id: x.id, data: x.entree, deleted: false } });
        });
        Object.keys(s.vu).forEach(k => {
            if (local.has(k) || !s.vu[k].trace) return;
            const n = k.indexOf('/');
            lignes.push({ k, trace: null, ligne: { user_id: uid, type: k.slice(0, n), entry_id: k.slice(n + 1), data: null, deleted: true } });
        });
        for (let n = 0; n < lignes.length; n += 100) {
            if (moi() !== uid) throw new Error('compte changé');
            const lot = lignes.slice(n, n + 100);
            const { data, error } = await sb.from(TABLE).upsert(lot.map(l => l.ligne), { onConflict: 'user_id,type,entry_id' }).select('type, entry_id, updated_at');
            if (error) throw error;
            const dates = new Map(data.map(l => [cle(l.type, l.entry_id), l.updated_at]));
            lot.forEach(l => { s.vu[l.k] = { trace: l.trace, date: dates.get(l.k) }; });
            noter(s);
        }
        noter(s);
        return lignes.length;
    }

    // ---------- Un tour complet ----------
    async function tour() {
        const uid = moi(), sb = window.SupaAuth && window.SupaAuth.client;
        if (!uid || !sb || !hb()) return null;
        try {
            const s = prendreLaPlace(uid);
            const venus = await ramener(sb, uid, s), partis = await envoyer(sb, uid, s);
            panne = false;
            dernier = Date.now();
            return { venus, partis };
        } catch (e) {
            panne = true;
            console.warn('[mon contenu] pas encore synchronisé :', e.message || e);
            return null;
        } finally { dire(); }
    }
    /** Un seul tour à la fois, toutes fenêtres comprises. Demandé pendant un tour : il en suit un autre. */
    function synchroniser() {
        clearTimeout(minuteur);
        const lancer = () => (navigator.locks ? navigator.locks.request('bb-mon-contenu', tour) : tour());
        const p = (enCours || Promise.resolve()).then(lancer);
        enCours = p;
        p.finally(() => { if (enCours === p) enCours = null; });
        return p;
    }
    const bientot = (ms) => { if (moi()) { clearTimeout(minuteur); minuteur = setTimeout(synchroniser, ms); } };

    /** Avant de se déconnecter : tout est parti, on ne laisse rien ici. Sinon, le contenu reste sur l'appareil. */
    async function quitter() {
        const r = await Promise.race([synchroniser(), new Promise(f => setTimeout(f, 5000, null))]);
        ferme = true;                           // plus aucun tour : il ramènerait ce qu'on retire
        if (!r) return false;
        localStorage.removeItem(CONTENU);
        localStorage.removeItem(SUIVI);
        return true;
    }

    /** La phrase en bas de l'écran « Mon contenu ». */
    function dire() {
        const el = document.getElementById('hb-compte');
        if (el) el.textContent = !moi() ? 'Sur cet appareil seulement. Connecte-toi pour le retrouver ailleurs.'
            : panne ? 'Pas encore envoyé sur ton compte : nouvel essai dès que possible.'
            : dernier ? 'Enregistré sur ton compte : tu le retrouves sur tous tes appareils.' : 'Envoi sur ton compte…';
    }

    document.addEventListener('srd-homebrew-change', () => { if (!jEcris) bientot(2000); });
    document.addEventListener('contenu-ouvert', () => { dire(); bientot(0); });
    window.addEventListener('online', () => bientot(500));
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - dernier > 60000) bientot(300); });
    if (window.SupaAuth && window.SupaAuth.client) window.SupaAuth.client.auth.onAuthStateChange((quoi, session) => {
        compte = (session && session.user && session.user.id) || null;
        if (session && !dernier) setTimeout(() => bientot(0), 300);        // jamais d'appel à la base dans ce rappel : il attendrait sans fin
    });

    window.MonContenu = { synchroniser, quitter, dire, oublier: () => localStorage.removeItem(SUIVI) };
})();
