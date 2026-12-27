// Partager sa fiche : elle voyage entière dans le lien (« fiche/#fiche=… »), sans compte et sans rien poser sur Internet.
// Le QR code, plus petit, en porte une version aux textes raccourcis. Celui qui l'ouvre la lit ; il ne peut rien y changer.
(function () {
    const F = window.FICHE, { V } = M, PREFIXE = '#fiche=', POIDS_MAX = 3e6, QR_CONFORT = 1400, QR_MAX = 2900;
    // Ce qui reste chez toi : ton carnet, ton histoire, tes images.
    const PRIVE = /journal|notes|npcs|quests|lieux|backstory|avatar|portraits|background-image|custom-background|macros/, PRIVE_FICHE = ['docs', 'mouvements', 'sceaux'];
    const objet = (x) => !!x && typeof x === 'object';

    // ---------- Emballer ----------
    function cles() {
        const o = {}, id = F.id + '_';
        Object.keys(localStorage).forEach(k => {
            if (!k.startsWith(id + 'dnd-')) return; const nom = k.slice(id.length), v = localStorage.getItem(k); if (!v || PRIVE.test(nom)) return;
            let x = v; try { const j = JSON.parse(v); if (objet(j)) x = j; } catch { /* du texte simple */ }
            if (nom === 'dnd-fiche' && objet(x)) PRIVE_FICHE.forEach(c => delete x[c]);
            if (!objet(x) || Object.keys(x).length) o[nom] = x;
        });
        return o;
    }
    /** Les images ne partent jamais. Au-delà de `max` lettres, un texte est coupé ; à 0, il disparaît. */
    const alleger = (x, max) => typeof x === 'string' ? (/^data:/.test(x) ? '' : x.length <= Math.max(max, 60) ? x : max ? x.slice(0, max) + '…' : '')
        : Array.isArray(x) ? x.map(y => alleger(y, max)) : objet(x) ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, alleger(y, max)])) : x;
    async function passer(octets, flux, max = Infinity) {
        const l = new Blob([octets]).stream().pipeThrough(flux).getReader(), bouts = []; let n = 0;
        for (;;) { const { done, value } = await l.read(); if (done) break; n += value.length; if (n > max) { l.cancel(); throw Error('trop gros'); } bouts.push(value); }
        return new Uint8Array(await new Blob(bouts).arrayBuffer());
    }
    async function emballer(o) {
        const u = await passer(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('deflate-raw')); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
        return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    async function deballer(s) {
        const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')), u = await passer(Uint8Array.from(b, c => c.charCodeAt(0)), new DecompressionStream('deflate-raw'), POIDS_MAX);
        const o = JSON.parse(new TextDecoder().decode(u)), data = {}; if (!objet(o) || Array.isArray(o)) throw Error('illisible');
        Object.entries(o).slice(0, 400).forEach(([k, v]) => { if (/^dnd-[\w-]+$/.test(k) && !PRIVE.test(k)) data[k] = objet(v) ? JSON.stringify(v) : String(v); });
        return { data, court: !!o.court };
    }

    // ---------- Partager ----------
    async function liens() {
        F.garder(); const tout = cles(), ici = location.origin + location.pathname, faire = async (max) => ici + PREFIXE + await emballer(max === Infinity ? alleger(tout, max) : { ...alleger(tout, max), court: 1 });
        const long = await faire(Infinity); let court = long; for (const max of [600, 250, 100, 0]) { if (court.length <= QR_CONFORT) break; court = await faire(max); }
        return { long, court };
    }
    async function partager() {
        let l; try { l = await liens(); } catch (e) { console.error('[partager]', e); return M.outils.annoncer('Le lien n’a pas pu être fait', null, 'Ton navigateur est trop ancien. Exporte plutôt la fiche depuis les sauvegardes.'); }
        const coupe = l.court !== l.long, tient = l.court.length <= QR_MAX;
        M.outils.ouvrir('Partager la fiche', `<p>Celui qui ouvre ce lien lit la fiche telle qu’elle est maintenant. Il ne peut rien y changer, et il n’a pas besoin de compte.</p>
            ${window.Partage.bloc(l.long, { qr: tient ? l.court : '', nom: 'QR code de la fiche' })}
            ${tient ? `<p class="pale">${coupe ? 'Le QR code porte la fiche avec des textes raccourcis. Le lien porte tout.' : 'Le QR code et le lien portent toute la fiche.'}</p>` : '<p class="pale">Cette fiche est trop remplie pour un QR code. Envoie le lien.</p>'}
            ${l.long.length > 1900 && l.court.length < 1900 ? `<p class="pale">Discord refuse les messages de plus de 2000 lettres : <button type="button" class="bb-lien" data-copier-lien="${l.court}">copie le lien court</button></p>` : ''}
            <p class="pale">Ton carnet, ton histoire et tes images ne partent pas. Un lien déjà envoyé ne se reprend pas.</p>`, { garder: 'Fermer', fermer: '' });
    }
    document.addEventListener('click', (e) => { if (e.target.closest('[data-partager="fiche"]')) partager(); });

    // ---------- Lire une fiche reçue ----------
    const recue = () => !M.coteMJ && location.hash.startsWith(PREFIXE);
    async function ouvrirRecue() {
        M.appliquerReglages(); let r = null; try { r = await deballer(location.hash.slice(PREFIXE.length)); } catch (e) { console.error('[partager]', e); }
        if (!r || !F.emprunter({ genre: 'fichier', data: r.data })) {
            document.getElementById('fiche').innerHTML = '<div class="recue-ratee"><h1>Ce lien ne s’ouvre pas</h1><p>Il a peut-être été coupé en route. Demande à le recevoir de nouveau.</p><p><a class="bb-btn" href="../">Aller à l’accueil</a></p></div>'; return;
        }
        F.id = ''; M.P.groupe = null; V.recue = r.court ? 'court' : 'tout'; V.lecture = M.P.nom || 'Sans nom'; V.onglet = 'combat'; V.jets = []; document.body.classList.add('recue');
        document.title = `${V.lecture}, Bones & Blades`; M.dessiner();
    }
    const demarrer = M.demarrer; M.demarrer = () => recue() ? ouvrirRecue() : demarrer();
    addEventListener('hashchange', () => { if (recue()) location.reload(); });
})();
