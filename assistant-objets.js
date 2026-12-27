// =====================================================
// assistant-objets.js — la liste d'objets de l'assistant de création.
// On cherche ou on parcourt par rayon, on lit la fiche d'un objet en touchant
// son nom, on l'ajoute avec +. pj-tutorial.js lui donne les objets et garde le choix.
// =====================================================
(function () {
    'use strict';
    const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    /** Pour comparer deux noms : sans accents, sans parenthèses, sans pluriel. */
    const cle = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/’/g, "'")
        .replace(/\s*\(.*?\)/g, '').trim().replace(/([a-z]{2})(?:s|x)(?=[\s,-]|$)/g, '$1');

    const RAYONS = [['weapon', 'Armes'], ['armor', 'Armures'], ['adventuring-gear', 'Matériel'], ['tools', 'Outils'],
                    ['mounts-and-vehicles', 'Montures'], ['perso', 'Mes objets']];

    const degats = (t) => (window.SRDAuto && window.SRDAuto.DMG_FR[t]) || t || '';
    /** L'essentiel d'un objet en une ligne : dégâts ou CA, prix. */
    function resume(e) {
        const ca = e.armor_class;
        return [e.damage && e.damage.dice ? `${e.damage.dice} ${degats(e.damage.type)}` : '',
            ca ? (e.armor_category === 'Shield' ? `CA +${ca.base}` : `CA ${ca.base}${ca.dex_bonus ? ' + Dex' : ''}${ca.max_bonus ? ` (max ${ca.max_bonus})` : ''}`) : '',
            e.cost].filter(Boolean).join(', ');
    }

    /** etat : { rayon, texte } ; combien(id) : la quantité déjà prise. */
    function html(objets, etat, combien) {
        const miens = objets.some(e => e.source === 'perso');
        const rayons = RAYONS.filter(([id]) => id !== 'perso' || miens);
        return `<h3 class="pjw-h">Ajouter des objets</h3>
            <input type="search" class="pjw-in" data-filter="objets" value="${esc(etat.texte)}" placeholder="Chercher un objet…" aria-label="Chercher un objet">
            <div class="pjw-tabs pjw-rayons" role="tablist" aria-label="Rayons">${rayons.map(([id, nom]) =>
                `<button type="button" class="pjw-tab${id === etat.rayon ? ' is-on' : ''}" role="tab" aria-selected="${id === etat.rayon}" data-pick="rayon" data-id="${id}">${nom}</button>`).join('')}</div>
            <div class="pjw-objets">${lignes(objets, etat, combien)}</div>
            <button type="button" class="pjw-btn" data-creer="equipment">+ Créer un objet</button>`;
    }

    /** Un mot cherché passe avant le rayon : on cherche partout. */
    function lignes(objets, etat, combien) {
        const q = cle(etat.texte);
        const vus = objets.filter(e => q ? cle(e.name).includes(q)
            : etat.rayon === 'perso' ? e.source === 'perso' : e.category === etat.rayon)
            .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
        if (!vus.length) return `<p class="pjw-note">${q ? 'Aucun objet de ce nom. Tu peux le créer juste en dessous.' : 'Rien dans ce rayon.'}</p>`;
        return vus.map(e => {
            const n = combien(e.id);
            return `<div class="pjw-objet${n ? ' is-on' : ''}">
                <button type="button" class="pjw-objet-nom" data-preview-eq="${esc(e.id)}"><b>${esc(e.name)}</b><small>${esc(resume(e))}</small></button>
                ${n ? `<button type="button" class="pjw-rond" data-pick="extra-del" data-id="${esc(e.id)}" aria-label="Retirer ${esc(e.name)}">−</button><span class="pjw-combien">${n}</span>` : ''}
                <button type="button" class="pjw-rond" data-pick="extra-add" data-id="${esc(e.id)}" aria-label="Ajouter ${esc(e.name)}">+</button></div>`;
        }).join('');
    }

    window.AssistantObjets = { html, lignes, resume, cle };
})();
