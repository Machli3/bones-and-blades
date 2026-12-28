// Côté ancienne fiche, quand la nouvelle l'appelle en coulisses (adresse avec « geste=… ») :
// elle ne montre que la fenêtre demandée (montée de niveau, impression, cartes de sorts, export, import), puis prévient qu'elle a fini.
(function () {
    const geste = new URLSearchParams(location.search).get('geste'); if (!geste || window.parent === window) return;
    const dire = (quoi, plus) => window.parent.postMessage(Object.assign({ bb: quoi }, plus), location.origin), pause = (ms) => new Promise(r => setTimeout(r, ms));
    const FENETRES = '#levelup-plan, #levelup-fx, .dlg-voile, #sheet-io, #createur-objet';
    let dit = false; const finir = (plus) => { if (dit) return; dit = true; (window.SyncQueue ? window.SyncQueue.quitter() : Promise.resolve()).then(() => dire('fini', plus)); };

    /** Un dé : c'est la fiche, autour de cette page, qui le fait rouler. Rend 0 si elle n'a pas pu. */
    window.lancerDeFiche = (faces) => new Promise(r => {
        const garde = setTimeout(() => r(0), 13000);
        addEventListener('message', function lu(e) { if (e.source !== window.parent || e.origin !== location.origin || e.data?.bb !== 'de') return; removeEventListener('message', lu); clearTimeout(garde); r(+e.data.n || 0); });
        dire('de', { faces });
    });

    /** Attend que la fenêtre s'ouvre, puis que plus rien ne soit ouvert. */
    async function suivre() {
        for (let i = 0; i < 100 && !document.querySelector(FENETRES); i++) await pause(100);
        if (document.querySelector(FENETRES)) dire('pret');
        for (let vide = 0; vide < 5;) { await pause(120); vide = document.querySelector(FENETRES) ? 0 : vide + 1; }
    }
    const GESTES = {
        niveau: async () => { document.getElementById('btn-level-up').click(); await suivre(); },
        imprimer: async () => { await window.charger('impression'); const f = window.PrintSheet.demander(); suivre(); await f; await pause(400); },
        cartes: async () => { await window.charger('cartes-sorts'); const f = window.CartesSorts.ouvrir(); suivre(); await f; await pause(400); },
        exporter: async () => { await window.charger('export-import'); window.SheetIO.open('export'); await suivre(); },
        // Un objet neuf, une attaque ou un objet du sac à modifier : le numéro de la ligne est dans l'adresse.
        creer: async () => {
            const q = new URLSearchParams(location.search), n = (k) => q.has(k) ? +q.get(k) : null, liste = (k) => { try { return JSON.parse(localStorage.getItem(q.get('perso') + '_' + k)) || []; } catch { return []; } };
            const a = n('attaque'), o = n('objet'), objet = o === null ? null : liste('dnd-inventory')[o], item = a !== null ? liste('dnd-attacks')[a] : objet?.arme ? Object.assign({}, objet.arme, { name: objet.name }) : objet, arme = a !== null || !!objet?.arme;
            await window.charger('createur'); window.CreateurObjet.ouvrir({ onglet: q.get('onglet') || '', genre: arme ? 'arme' : q.get('genre') || '', item, index: arme ? a : o, dansSac: arme ? o : null }); await suivre();
            const cree = window.CreateurObjet.fait; if (cree) finir({ cree });
        },
        // Le compte : les mêmes boutons que dans le menu de l'accueil.
        donnees: async () => { await window.charger('legal'); finir({ dit: await window.Legal.exportAll() }); },
        deconnecter: async () => { document.getElementById('btn-signout').click(); await suivre(); },
        supprimer: async () => { document.getElementById('btn-supprimer-compte').click(); await suivre(); },
        importer: async () => { await window.charger('export-import'); window.SheetIO.open('import'); await suivre(); }
    };
    // « Ouvrir le grimoire » mène à l'onglet Sorts de la nouvelle fiche ; un personnage importé s'ouvre dans la nouvelle fiche.
    document.addEventListener('click', (e) => { if (!e.target.closest('.lvfx-grim')) return; e.stopPropagation(); e.preventDefault(); finir({ onglet: 'sorts' }); }, true);
    addEventListener('load', async () => {
        try {
            await window.charger('dialogues'); if (window.SheetStore) window.SheetStore.open = (id) => finir({ perso: id });
            // L'export d'un compte relit le cloud : ce qui attend l'envoi part donc d'abord.
            window.compteParti = () => { dit = true; dire('parti'); };
            if (/exporter|importer|donnees|deconnecter|supprimer/.test(geste) && window.SupaAuth) { await window.SupaAuth.getUser?.(); await window.SyncQueue?.quitter(); }
            await GESTES[geste](); finir();
        } catch (e) { console.error('[invité]', e); dire('rate'); }
    });
})();
