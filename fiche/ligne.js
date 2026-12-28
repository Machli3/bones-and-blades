// La ligne : ce qui relie une table à la base (docs/base-2-groupe.sql). Le côté MJ est dans ligne-mj.js, le côté joueur dans ligne-joueur.js.
// Sans compte, sans réseau ou sans la base, rien ne casse : la table marche comme avant, sur cet appareil.
(function () {
    // Une fausse base pour les essais, seulement quand le site tourne sur cet ordinateur.
    const ici = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname), essai = ici && localStorage.getItem('bb-base-essai');
    const BASE = essai || 'https://evqlchcerjqefbakridj.supabase.co', CLE = 'sb_publishable_58JgEM-YyuvAefWH8UpSYg_IfYuOmr9';      // les mêmes que dans auth.js ; cette clé est publique
    const JETON = `sb-${new URL(BASE).hostname.split('.')[0]}-auth-token`, SCRIPT = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    const souci = (code) => Object.assign(new Error(code), { code });
    /** Un compte est-il ouvert sur cet appareil ? */
    const connecte = () => { try { return !!JSON.parse(localStorage.getItem(JETON))?.access_token; } catch { return false; } };

    /** L'adresse mail du compte ouvert, lue sur cet appareil. */
    const adresse = () => { try { return JSON.parse(localStorage.getItem(JETON))?.user?.email || ''; } catch { return ''; } };

    let porte = null;
    /** Le lien avec la base ne se charge que si on s'en sert. */
    function client() {
        porte = porte || new Promise((bon, rate) => { if (window.supabase) return bon(); const s = document.createElement('script'); s.src = SCRIPT; s.onload = bon; s.onerror = () => { s.remove(); rate(souci('RESEAU')); }; document.head.append(s); })
            .then(() => window.supabase.createClient(BASE, CLE, { auth: { detectSessionInUrl: false } }));
        porte.catch(() => { porte = null; }); return porte;
    }
    /** Appelle une fonction de la base. En cas d'ennui, l'erreur porte un « code » : RESEAU, NON_CONNECTE, PAS_PRETE, FERMEE… */
    async function appel(nom, args) {
        if (!connecte()) throw souci('NON_CONNECTE'); const c = await client(); let r;
        try { r = await c.rpc(nom, args); } catch { throw souci('RESEAU'); }
        if (r.error) { const { code = '', message = '' } = r.error; console.warn('[ligne]', nom, code, message); throw souci(['PGRST202', '42883'].includes(code) || r.status === 404 ? 'PAS_PRETE' : r.status === 401 || /^PGRST30/.test(code) ? 'NON_CONNECTE' : !r.status || r.status >= 500 || r.status === 429 ? 'RESEAU' : 'REFUS'); }
        if (r.data?.erreur) throw souci(r.data.erreur); return r.data;
    }
    const DIRE = { RESEAU: 'Pas de réseau. Réessaie dans un instant.', NON_CONNECTE: 'Connecte-toi d’abord à ton compte, depuis l’accueil.', PAS_PRETE: 'Les tables en ligne ne sont pas encore ouvertes sur ce site.', CODE_INCONNU: 'Aucune table n’a ce code. Vérifie-le avec ton MJ.', TROP_D_ESSAIS: 'Trop d’essais. Attends une heure, ou demande le bon code à ton MJ.', COMPLET: 'Cette table est complète.', TROP_GROS: 'C’est trop lourd pour partir en ligne. Allège les images ou les textes.', TROP_DE_TABLES: 'Tu as déjà vingt tables en ligne.', FERMEE: 'Cette table n’est plus en ligne.' };
    const dire = (e) => DIRE[e.code] || 'Ça n’a pas marché. Réessaie dans un instant.';

    /** Prévient quand la table change. En direct si possible ; sinon on va voir toutes les six secondes. */
    function ecouter(id, fn) {
        let direct = false, canal = null, fini = false, derniere = Date.now(); const voir = () => { derniere = Date.now(); fn(); M.releverJets?.(); };
        client().then(async (c) => { if (fini) return; await c.realtime.setAuth().catch(() => {}); canal = c.channel('groupe-' + id).on('postgres_changes', { event: '*', schema: 'public', table: 'groupe_signaux', filter: `groupe_id=eq.${id}` }, voir).subscribe((s) => { direct = s === 'SUBSCRIBED'; if (direct) voir(); }); if (fini) c.removeChannel(canal); }).catch(() => {});
        const t = setInterval(() => { if (Date.now() - derniere > (document.hidden ? 60000 : direct ? 45000 : 6000)) voir(); }, 2000), retour = () => { if (!document.hidden) voir(); };
        addEventListener('online', voir); document.addEventListener('visibilitychange', retour);
        return () => { fini = true; clearInterval(t); removeEventListener('online', voir); document.removeEventListener('visibilitychange', retour); if (canal) client().then(c => c.removeChannel(canal)).catch(() => {}); };
    }

    // ---------- Les photos : elles voyagent à part, une seule fois ----------
    const PHOTO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/, REF = /^bb:[0-9a-f]{40}$/, photos = new Map(), refs = new Map(), posees = new Set();
    /** Une empreinte courte : la même image donne toujours la même. */
    const empreinte = (s, graine = 0) => { let a = 0xdeadbeef ^ graine, b = 0x41c6ce57 ^ graine; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0'); };
    const refDe = (p) => { if (REF.test(p || '')) return p; if (!PHOTO.test(p || '') || p.length > 400000) return ''; let r = refs.get(p); if (!r) { r = 'bb:' + (empreinte(p, 1) + empreinte(p, 2) + empreinte(p, 3)).slice(0, 40); refs.set(p, r); photos.set(r, p); } return r; };
    const vraie = (r) => PHOTO.test(r || '') ? r : photos.get(r) || '';
    const lesRefs = (x) => [...new Set(JSON.stringify(x ?? null).match(/bb:[0-9a-f]{40}/g) || [])];
    async function envoyerPhotos(id, x) { for (const r of lesRefs(x)) { if (posees.has(id + r)) continue; if (photos.has(r)) await appel('groupe_photo_poser', { p_id: id, p_cle: r, p_photo: photos.get(r) }); posees.add(id + r); } }
    async function chercherPhotos(id, x) { const manque = lesRefs(x).filter(r => !photos.has(r)); lesRefs(x).forEach(r => posees.add(id + r)); for (let i = 0; i < manque.length; i += 8) Object.entries(await appel('groupe_photos_lire', { p_id: id, p_cles: manque.slice(i, i + 8) }) || {}).forEach(([r, p]) => { if (PHOTO.test(p)) { photos.set(r, p); refs.set(p, r); } }); }

    // ---------- Ce qui arrive des autres est remis au propre avant d'être montré ----------
    const PIECES = ['Platine', 'Or', 'Électrum', 'Argent', 'Cuivre'], mot = (x, n = 200) => String(x ?? '').slice(0, n), nb = (x, d = 0) => Number.isFinite(+x) ? +x : d, objet = (x) => !!x && typeof x === 'object' && !Array.isArray(x), liste = (x) => Array.isArray(x) ? x.filter(objet) : [];
    const pieces = (p) => Object.fromEntries(PIECES.filter(k => nb(p?.[k]) > 0).map(k => [k, Math.floor(nb(p[k]))])), parNom = (o, f) => objet(o) ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== '__proto__').map(([k, v]) => [k, f(v)])) : {};
    const chose = (x) => ({ nom: mot(x.nom, 120), desc: mot(x.desc, 20000), image: (Object.hasOwn(M.ENCRE_ETATS, x.image || '') || Object.hasOwn(M.ENCRE, 'etat-' + x.image)) ? x.image : 'Coffre', photo: refDe(x.photo), couleur: /^#[0-9a-f]{3,8}$/i.test(x.couleur || '') ? x.couleur : '#c9762f', qte: Math.max(1, Math.floor(nb(x.qte, 1))) });
    const etatsDe = (l) => (Array.isArray(l) ? l : []).slice(0, 30).map(n => mot(n, 60));
    const resume = (r) => objet(r) ? { qui: mot(r.qui, 120), pv: nb(r.pv), max: Math.max(1, nb(r.max, 1)), etats: etatsDe(r.etats) } : { qui: '', pv: 0, max: 1, etats: [] };
    const allie = (a) => ({ nom: mot(a.nom, 80), qui: mot(a.qui, 120), ...('pv' in a && 'max' in a ? { pv: nb(a.pv), max: Math.max(1, nb(a.max, 1)) } : {}), ...('etats' in a ? { etats: etatsDe(a.etats) } : {}) });
    function nettoyer(e) {
        const b = objet(e.butin) ? e.butin : {}, s = e.seance, d = b.des;
        return { permis: { pv: !!e.permis?.pv, etats: !!e.permis?.etats }, seance: s && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(s.quand) ? { quand: mot(s.quand, 30), duree: nb(s.duree, 4), mot: mot(s.mot, 200) } : null,
            ordre: liste(e.ordre).map(o => ({ id: mot(o.id, 130), nom: mot(o.nom, 120), val: nb(o.val), camp: o.camp === 'ennemi' ? 'ennemi' : '', mort: !!o.mort })), actif: mot(e.actif, 130), round: Math.max(1, nb(e.round, 1)), lance: !!e.lance,
            butin: { pieces: pieces(b.pieces), objets: liste(b.objets).map(o => ({ id: mot(o.id, 40), ...chose(o), pris: parNom(o.pris, n => Math.max(0, Math.floor(nb(n)))) })), parts: parNom(b.parts, pieces), accords: parNom(b.accords, Boolean), des: objet(d) ? { n: mot(d.n, 60), nom: mot(d.nom, 120), jets: liste(d.jets).map(j => ({ q: mot(j.q, 80), n: nb(j.n), d: nb(j.d) })) } : null },
            envois: liste(e.envois).map(v => { const x = objet(v.x) ? v.x : {}, genre = ['objet', 'argent', 'document'].includes(x.genre) ? x.genre : 'objet'; return { id: mot(v.id, 40), a: mot(v.a, 80), statut: ['attente', 'accepte', 'refuse', 'accorde', 'depose'].includes(v.statut) ? v.statut : 'refuse', x: { ...chose(x), genre, pieces: pieces(x.pieces) } }; }),
            autres: liste(e.autres).map(allie) };
    }

    // ---------- Réunir deux versions de la table ----------
    const egal = (a, b) => { if (a === b || (a == null && b == null)) return true; if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false; if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => egal(x, b[i])); return [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => egal(a[k], b[k])); };
    /** « avant » est la dernière version commune. Ce que je n'ai pas touché suit l'autre ; ce que nous avons touché tous les deux me revient, sauf les quantités, qui s'additionnent. */
    function fusion(avant, moi, autre, compte) {
        if (egal(moi, avant)) return autre; if (egal(autre, avant) || egal(moi, autre)) return moi;
        if (compte && [avant ?? 0, moi ?? 0, autre ?? 0].every(x => typeof x === 'number')) return Math.max(0, (moi || 0) + (autre || 0) - (avant || 0));
        if (Array.isArray(moi) && Array.isArray(autre)) { const c = (x) => x.id || x.nom, par = (l) => new Map((l || []).map(x => [c(x), x])), A = par(avant), Mo = par(moi), Au = par(autre), [un, deux] = egal([...A.keys()], [...Mo.keys()]) ? [Au, Mo] : [Mo, Au]; return [...new Set([...un.keys(), ...deux.keys()])].map(k => fusion(A.get(k), Mo.get(k), Au.get(k))).filter(x => x !== undefined); }
        if (objet(moi) && objet(autre)) { const r = {}; new Set([...Object.keys(moi), ...Object.keys(autre)]).forEach(k => { const x = fusion(avant?.[k], moi[k], autre[k], k === 'qte' || compte === 'pieces' || (k === 'pieces' && 'pieces')); if (x !== undefined) r[k] = x; }); return r; }
        return moi;
    }

    // ---------- Peut-on redessiner maintenant ? ----------
    let appuye = false; ['pointerdown', 'pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => { appuye = t === 'pointerdown'; }, true));
    /** Une fenêtre est ouverte, on lit une fiche, on fait glisser quelque chose, ou on écrit : ce n'est pas le moment. */
    const occupe = () => window.FICHE.pause || M.V.lecture || document.querySelector('dialog[open]') || appuye || document.body.classList.contains('ca-roule') || document.activeElement?.closest?.('#fiche input:not([type=checkbox]), #fiche textarea, #fiche [contenteditable]');

    M.neufId = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), n => n.toString(36).padStart(2, '0')).join('');
    M.ligne = { connecte, adresse, appel, dire, ecouter, empreinte, refDe, vraie, lesRefs, envoyerPhotos, chercherPhotos, nettoyer, resume, allie, egal, fusion, occupe };
})();
