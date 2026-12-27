// =====================================================
// Le site posé sur le téléphone, comme une application (accueil et fiche).
//   • tout bouton `data-installer` propose de l'installer ;
//   • Android et ordinateur : le navigateur s'en charge. iPhone : lui seul
//     peut le faire, on montre donc les gestes ;
//   • la barre du haut du téléphone prend la couleur de la page.
// =====================================================
(function () {
    'use strict';
    if (window.parent !== window) return;          // une fenêtre du site ouverte par-dessus la fiche
    const html = document.documentElement, NON = 'bb-appli-non';
    const posee = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    const android = /Android/.test(navigator.userAgent);
    let demande = null;          // l'installation que le navigateur nous laisse lancer

    // Dans l'application, on demande au téléphone de ne pas effacer les personnages pour faire de la place.
    if (posee) { html.classList.add('appli-posee'); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); }

    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); demande = e; });
    window.addEventListener('appinstalled', () => { demande = null; html.classList.add('appli-posee'); retirerInvitation(); });

    // ---------- La couleur de la barre du haut ----------
    const couleur = () => { const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = document.body.classList.contains('theme-dark') ? '#2e241d' : '#eadbb9'; };
    new MutationObserver(couleur).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    couleur();

    // ---------- Installer ----------
    const GESTES = iphone ? ['Ouvre bones-and-blades.fr dans Safari.', 'Touche le bouton Partager : un carré avec une flèche vers le haut.', 'Descends, puis touche « Sur l’écran d’accueil ».', 'Touche « Ajouter ».']
        : android ? ['Ouvre bones-and-blades.fr dans Chrome.', 'Touche les trois points, en haut à droite.', 'Touche « Ajouter à l’écran d’accueil » ou « Installer l’application ».']
        : ['Ouvre bones-and-blades.fr dans ton navigateur.', 'Ouvre son menu.', 'Touche « Ajouter à l’écran d’accueil ».'];

    const poser = async () => { const d = demande; demande = null; d.prompt(); await d.userChoice; };          // elle ne sert qu'une fois
    /** Sur ordinateur : un QR code, à lire avec l'appareil photo du téléphone. */
    const surOrdi = !iphone && !android && !matchMedia('(pointer: coarse)').matches;
    const versTelephone = () => `<h2 id="appli-titre">Sur ton téléphone</h2><div class="appli-qr">${window.QR.svg('https://bones-and-blades.fr/', 'Ouvrir bones-and-blades.fr')}</div>
        <ol><li>Ouvre l’appareil photo de ton téléphone et vise ce dessin.</li><li>Touche l’adresse qui apparaît.</li><li>Connecte-toi : tes personnages sont là.</li><li>Dans le menu, touche « Sur ton téléphone » pour garder le site comme une application.</li></ol>
        <div class="appli-boutons"><button type="button" class="bb-btn bb-btn-plein" autofocus>Compris</button>${demande ? '<button type="button" class="bb-btn" data-poser>Installer aussi sur cet ordinateur</button>' : ''}</div>`;

    async function installer() {
        if (demande && !surOrdi) {
            await poser(); return;
        }
        const f = document.createElement('dialog'); f.className = 'bb appli-aide'; f.setAttribute('aria-labelledby', 'appli-titre');
        f.innerHTML = surOrdi ? versTelephone() : `<h2 id="appli-titre">Installer l’application</h2><ol>${GESTES.map(g => `<li>${g}</li>`).join('')}</ol>`
            + (iphone ? '<p>Sur iPhone, l’application s’ouvre vide : connecte-toi à ton compte dedans pour retrouver tes personnages.</p>' : '')
            + '<button type="button" class="bb-btn bb-btn-plein">Compris</button>';
        f.addEventListener('click', (e) => { if (e.target.closest('[data-poser]')) poser(); if (e.target === f || e.target.closest('button')) f.close(); });
        f.addEventListener('close', () => f.remove());
        document.body.append(f); f.showModal();
    }

    // ---------- L'invitation, en bas des personnages (téléphone et tablette) ----------
    const retirerInvitation = () => { const i = document.getElementById('appli-invite'); if (i) i.remove(); };
    const heros = document.querySelector('#home-screen .mes-heros');
    if (heros && !posee && matchMedia('(pointer: coarse)').matches && !localStorage.getItem(NON))
        heros.insertAdjacentHTML('beforeend', '<div id="appli-invite"><p>Ce site s’installe sur ton téléphone comme une application, et marche même sans réseau.</p><button type="button" class="bb-btn" data-installer>Installer</button><button type="button" class="bb-lien" data-appli-non>Non merci</button></div>');

    document.addEventListener('click', (e) => {
        if (e.target.closest('[data-installer]')) installer();
        else if (e.target.closest('[data-appli-non]')) { localStorage.setItem(NON, '1'); retirerInvitation(); }
    });
})();
