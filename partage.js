// =====================================================
// partage.js — partager par un lien ou un QR code (accueil et fiche).
//   Partage.bloc(url, texte)   le QR code et ses boutons « Copier le lien », « Envoyer »
//   Partage.invitation()       l'invitation à une table reçue par un lien, si elle attend encore
// Le lien d'une table est « …/#table=CODE ». Ce qui suit le « # » reste dans le navigateur : aucun serveur ne le reçoit.
// =====================================================
(function () {
    'use strict';
    const CLE = 'bb-invitation', TROIS_JOURS = 3 * 864e5, CODE = /^[A-Z0-9]{6}$/;
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

    // ---------- Montrer un lien ----------
    const boutons = (url, dit = 'Copier le lien') => `<button type="button" class="bb-btn bb-btn-plein" data-copier-lien="${esc(url)}">${dit}</button>${navigator.share ? `<button type="button" class="bb-btn" data-envoyer-lien="${esc(url)}">Envoyer</button>` : ''}`;
    /** `qr` : l'adresse à dessiner, si elle diffère de celle qu'on copie. */
    function bloc(url, { qr = url, nom = 'QR code à lire avec un téléphone' } = {}) {
        const dessin = qr ? window.QR.svg(qr, nom) : '';
        return `${dessin ? `<div class="appli-qr partage-qr${qr.length > 300 ? ' serre' : ''}">${dessin}</div>` : ''}<div class="appli-boutons">${boutons(url)}</div>`;
    }
    document.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-copier-lien], [data-envoyer-lien]'); if (!b) return;
        e.preventDefault(); e.stopPropagation(); const url = b.dataset.copierLien || b.dataset.envoyerLien;
        if (b.dataset.envoyerLien) { try { await navigator.share({ url }); } catch { /* il a changé d'avis */ } return; }
        const avant = b.dataset.dit = b.dataset.dit || b.textContent;
        try { await navigator.clipboard.writeText(url); b.textContent = 'Lien copié'; setTimeout(() => { b.textContent = avant; }, 1800); }
        catch { b.insertAdjacentHTML('afterend', `<input class="partage-adresse" readonly value="${esc(url)}" aria-label="Le lien à copier">`); b.nextElementSibling.select(); b.remove(); }
    }, true);

    // ---------- Recevoir une invitation ----------
    const lire = () => { try { const i = JSON.parse(localStorage.getItem(CLE)); return i && CODE.test(i.code) && Date.now() - i.quand < TROIS_JOURS ? i : null; } catch { return null; } };
    const garder = (i) => localStorage.setItem(CLE, JSON.stringify(i)), oublier = () => localStorage.removeItem(CLE);
    window.Partage = { bloc, boutons, invitation: lire, oublier };

    const accueil = document.getElementById('home-screen'); if (!accueil) return;
    function relever() {
        const code = decodeURIComponent((location.hash.match(/^#table=([^&]+)/) || [])[1] || '').toUpperCase(); if (!code) return;
        history.replaceState(history.state, '', location.pathname + location.search); if (CODE.test(code)) garder({ code, quand: Date.now() });
    }
    const personnages = () => { try { return JSON.parse(localStorage.getItem('dnd-character-list') || '[]').filter(c => c && c.id && !c.archived); } catch { return []; } };
    const visiteur = () => document.body.classList.contains('est-visiteur');
    function contenu() {
        if (visiteur()) return '<h2 id="invite-titre">On t’invite à une table</h2><p>Connecte-toi, ou crée ton compte. L’invitation t’attend : tu choisiras ton personnage juste après.</p><div class="appli-boutons"><button type="button" class="bb-btn bb-btn-plein" data-invite="fermer">Compris</button></div>';
        const L = personnages();
        return `<h2 id="invite-titre">On t’invite à une table</h2>${L.length ? `<p>Avec quel personnage viens-tu ?</p><div class="invite-heros">${L.map(c => `<button type="button" class="bb-btn" data-invite="venir" data-perso="${esc(c.id)}"><b>${esc(c.name || 'Sans nom')}</b><span>${esc([c.class, c.level && 'niveau ' + c.level].filter(Boolean).join(', '))}</span></button>`).join('')}</div><p class="pale">Ton MJ pourra lire sa fiche. Toi seul peux la changer.</p>` : '<p>Crée d’abord ton personnage. L’invitation t’attend : reviens ensuite sur l’accueil.</p>'}
            <div class="appli-boutons">${L.length ? '' : '<button type="button" class="bb-btn bb-btn-plein" data-invite="fermer">Compris</button>'}<button type="button" class="bb-lien" data-invite="non">Refuser l’invitation</button></div>`;
    }
    let boite = null, dite = '';
    /** La question se pose sur l'accueil, une fois par visite, et suit la liste des personnages qui arrive du compte. */
    function demander() {
        if (!lire()) return; const etat = visiteur() ? 'visiteur' : accueil.classList.contains('hidden') ? '' : 'accueil'; if (!etat) return;
        const h = contenu(); if (boite) { if (boite.dataset.h !== h) { boite.dataset.h = h; boite.innerHTML = h; } return; }
        if (dite === etat || document.querySelector('dialog[open]')) return; dite = etat;
        boite = document.createElement('dialog'); boite.className = 'bb appli-aide'; boite.setAttribute('aria-labelledby', 'invite-titre'); boite.dataset.h = h; boite.innerHTML = h;
        boite.addEventListener('click', (e) => {
            const d = e.target.closest('[data-invite]')?.dataset; if (!d) { if (e.target === boite) boite.close(); return; }
            if (d.invite === 'non') oublier();
            if (d.invite === 'venir') { garder({ ...lire(), perso: d.perso }); location.href = 'fiche/?perso=' + encodeURIComponent(d.perso); return; }
            boite.close();
        });
        boite.addEventListener('close', () => { boite.remove(); boite = null; }); document.body.append(boite); boite.showModal();
    }
    relever(); addEventListener('hashchange', () => { relever(); dite = ''; });
    setInterval(demander, 700);
})();
