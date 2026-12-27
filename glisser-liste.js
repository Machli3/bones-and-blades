// glisser-liste.js — ranger une liste en la faisant glisser (souris et doigt).
// Les flèches ▲▼ restent : elles sont précises, accessibles au clavier,
// et certains les préfèrent. Le glissement s'ajoute à côté.
//
// Pointer Events plutôt que l'API HTML5 drag : celle-ci ne fonctionne pas
// au doigt, et une fiche se remplit beaucoup sur téléphone, en pleine
// partie. Ici, souris et doigt suivent le même chemin.
//
// Sur écran tactile on exige un appui maintenu (250 ms) avant de saisir :
// sans ça, le moindre défilement de la page arracherait une ligne.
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
