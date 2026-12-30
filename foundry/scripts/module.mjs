// Bones & Blades pour Foundry : les boutons et les fenêtres. Le travail est dans comparer.mjs et appliquer.mjs.
import { MODULE, lireExport, comparer, marque } from './comparer.mjs';
import { appliquer, annuler, creer, peutAnnuler } from './appliquer.mjs';

const { DialogV2 } = foundry.applications.api;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ''));
const plusieurs = (n, un, des) => `${n} ${n > 1 ? des : un}`;
const estPerso = (a) => a?.type === 'character';

/** Première fenêtre : le fichier, et le personnage à mettre à jour (déjà choisi quand on part de sa fiche). */
async function demanderFichier(acteur) {
    const miens = game.actors.filter(a => estPerso(a) && a.isOwner), peutCreer = Actor.implementation.canUserCreate(game.user);
    const choix = acteur ? '' : `<label class="bnb-champ">Personnage
        <select name="cible"><option value="">Le retrouver par son nom</option>${miens.map(a => `<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}${peutCreer ? '<option value="neuf">Créer un nouveau personnage</option>' : ''}</select></label>`;
    return DialogV2.wait({
        window: { title: acteur ? `Mettre à jour ${acteur.name}` : 'Bones & Blades', icon: 'fa-solid fa-book-skull' }, position: { width: 460 }, rejectClose: false,
        content: `<div class="bnb"><p>Sur le site : menu <b>Sauvegardes</b>, <b>Exporter sa fiche</b>, puis <b>Personnage pour Foundry VTT</b>. Choisis ici le fichier obtenu.</p>
            <label class="bnb-champ">Fichier <input type="file" name="fichier" accept=".json,application/json"></label>${choix}
            <p class="bnb-note">Rien ne change avant que tu aies vu la liste.</p></div>`,
        buttons: [
            { action: 'lire', label: 'Voir les changements', icon: 'fa-solid fa-list-check', default: true, callback: async (e, bouton) => { const f = bouton.form.elements, fichier = f.fichier.files[0]; return { texte: fichier ? await fichier.text() : '', cible: f.cible?.value ?? '' }; } },
            { action: 'non', label: 'Fermer', callback: () => null }
        ]
    });
}

function choisirCible(source, cible) {
    if (cible === 'neuf') return null;
    if (cible) return game.actors.get(cible);
    const meme = game.actors.filter(a => estPerso(a) && a.isOwner && a.name.trim().toLowerCase() === source.name.trim().toLowerCase());
    if (meme.length > 1) { const liens = meme.filter(marque); if (liens.length === 1) return liens[0]; throw new Error(`Plusieurs personnages s’appellent « ${source.name} ». Choisis le bon dans la liste.`); }
    return meme[0] || null;
}

const liste = (titre, noms, note = '') => (noms.length ? `<h4>${titre} (${noms.length})</h4>${note ? `<p class="bnb-note">${note}</p>` : ''}<ul>${noms.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '');

/** Deuxième fenêtre : ce qui va changer. Rend les options cochées, ou rien. */
async function montrerPlan(acteur, source, plan) {
    const noms = (l) => l.map(x => (x.neuf || x).name), touche = plan.ajouter.length + plan.modifier.length + plan.remplacer.length + plan.lier.length + plan.retirer.length;
    return DialogV2.wait({
        window: { title: `Mettre à jour ${acteur.name}`, icon: 'fa-solid fa-book-skull' }, position: { width: 520 }, rejectClose: false,
        content: `<div class="bnb"><p>${marque(acteur) ? '' : `Ce personnage n’a pas été fait avec Bones &amp; Blades : ses caractéristiques, ses compétences et ses points de vie maximum seront remplacés par ceux du site. `}Ses chiffres suivent ceux du site. Son jeton, ses droits et ce que tu as ajouté dans Foundry restent en place.</p>
            <div class="bnb-liste">${liste('Ajouté', noms(plan.ajouter))}${liste('Modifié', noms([...plan.modifier, ...plan.remplacer]))}${liste('Déjà là, laissé tel quel', noms(plan.lier).concat(noms(plan.garder)), 'Même nom des deux côtés : la version de Foundry est gardée.')}${liste('N’est plus sur le site', noms(plan.retirer))}
            ${touche ? '' : '<p>Aucun objet, sort ou capacité à changer.</p>'}${plan.classesEnTrop.length ? `<p class="bnb-alerte">Classe présente seulement dans Foundry : ${esc(noms(plan.classesEnTrop).join(', '))}. Elle s’ajoute au niveau. Retire-la si elle est en trop.</p>` : ''}</div>
            <label class="bnb-case"><input type="checkbox" name="partie" checked> <span>Prendre aussi les points de vie, l’argent, les emplacements et les utilisations du site<small>Décoche si vous avez joué dans Foundry depuis.</small></span></label>
            ${plan.retirer.length ? '<label class="bnb-case"><input type="checkbox" name="retirer" checked> <span>Retirer ce qui n’est plus sur le site</span></label>' : ''}</div>`,
        buttons: [
            { action: 'oui', label: 'Mettre à jour', icon: 'fa-solid fa-check', default: true, callback: (e, bouton) => ({ partie: bouton.form.elements.partie.checked, retirer: !!bouton.form.elements.retirer?.checked }) },
            { action: 'non', label: 'Ne rien changer', callback: () => null }
        ]
    });
}

async function lancer(acteur = null) {
    const r = await demanderFichier(acteur); if (!r?.texte) { if (r) ui.notifications.warn('Choisis d’abord un fichier.'); return; }
    try {
        const source = lireExport(r.texte), cible = acteur || choisirCible(source, r.cible);
        if (!cible) {
            if (!Actor.implementation.canUserCreate(game.user)) throw new Error('Tu n’as pas le droit de créer un personnage. Demande au MJ d’en créer un à ton nom, puis recommence.');
            if (r.cible !== 'neuf' && !await DialogV2.confirm({ window: { title: 'Bones & Blades' }, content: `<p>« ${esc(source.name)} » n’est pas encore dans ce monde. Le créer ?</p>`, rejectClose: false })) return;
            const a = await creer(source); a?.sheet.render({ force: true }); if (a) ui.notifications.info(`${a.name} est arrivé.`);
            return;
        }
        const plan = comparer(cible.toObject(), source), options = await montrerPlan(cible, source, plan); if (!options) return;
        await appliquer(cible, source, plan, options);
        const n = plan.ajouter.length + plan.modifier.length + plan.remplacer.length;
        ui.notifications.info(`${cible.name} est à jour (${plusieurs(n, 'élément changé', 'éléments changés')}). Pour revenir en arrière : menu de sa fiche, « Annuler la mise à jour ».`);
    } catch (e) { console.error(MODULE, e); ui.notifications.error(e.message); }
}

async function revenir(acteur) {
    if (!await DialogV2.confirm({ window: { title: 'Annuler la mise à jour' }, content: `<p>Remettre ${esc(acteur.name)} comme avant la dernière mise à jour ? Ce qui a changé depuis sera perdu.</p>`, rejectClose: false })) return;
    if (await annuler(acteur)) ui.notifications.info(`${acteur.name} est revenu comme avant.`);
}

// Dans le menu ⋮ d'une fiche de personnage
Hooks.on('getHeaderControlsActorSheetV2', (feuille, boutons) => {
    const a = feuille.document; if (!estPerso(a) || !a.isOwner || a.pack) return;
    boutons.push({ action: 'bnbMettreAJour', icon: 'fa-solid fa-book-skull', label: 'Mettre à jour (Bones & Blades)', onClick: () => lancer(a) });
    if (peutAnnuler(a)) boutons.push({ action: 'bnbAnnuler', icon: 'fa-solid fa-rotate-left', label: 'Annuler la mise à jour', onClick: () => revenir(a) });
});

// Dans l'onglet Acteurs
Hooks.on('renderActorDirectory', (onglet, element) => {
    const racine = element instanceof HTMLElement ? element : element[0]; if (racine.querySelector('.bnb-bouton')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'bnb-bouton'; b.innerHTML = '<i class="fa-solid fa-book-skull" inert></i> <span>Bones &amp; Blades</span>'; b.addEventListener('click', () => lancer());
    racine.querySelector('.directory-header')?.append(b);
});

Hooks.once('init', () => { game.modules.get(MODULE).api = { lireExport, comparer, appliquer, annuler, creer, lancer }; });
