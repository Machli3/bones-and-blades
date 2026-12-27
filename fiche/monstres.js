// Les monstres du jeu, et ceux que tu as créés : les chercher, les mettre au combat, lire leur fiche.
(function () {
    const { esc } = M, plat = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), listes = {};
    const bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    const texte = (a) => (Array.isArray(a?.text) ? a.text.join(' ') : String(a?.text || '')).replace(/\s+/g, ' ').trim(), nb = (v) => parseInt(v, 10) || 0;

    /** Une action écrite en toutes lettres → de quoi la lancer. Rien si ce n'est pas une attaque. */
    function attaque(a) {
        const t = texte(a), touche = /(?:attaque[^:.]{0,70}|corps à corps(?: ou à distance)?|à distance|distance)\s*:\s*([+\-−–]\s?\d+)/i.exec(t), fait = /Touché\s*:\s*([\s\S]*?)(?:\.(?:\s|$)|$)/i.exec(t); if (!touche && !fait) return null;
        const des = fait ? [...fait[1].matchAll(/\((\d+d\d+(?:\s*[+\-−–]\s*\d+)?)\)/g)].map(m => m[1].replace(/\s+/g, '').replace(/[−–]/g, '-')) : [], fixe = fait && /^(\d+)\s+dégâts?\b/i.exec(fait[1].trim());
        return { nom: a.name || 'Attaque', toucher: touche ? nb(touche[1].replace(/\s/g, '').replace(/[−–]/g, '-')) : null, de: des.join('+') || (fixe ? fixe[1] : '') };
    }
    const convertir = (x, mien) => { const ab = x.abilities || {}; return { nom: x.name, mien, type: [x.type, x.subtype].filter(Boolean).join(', '), fpd: x.cr_display || String(x.cr ?? ''), pv: nb(x.hp) || 1, ca: nb(x.ac), init: x.initiative ? nb(x.initiative) : Math.floor(((nb(ab.dex) || 10) - 10) / 2), attaques: (x.actions || []).map(attaque).filter(a => a && a.toucher != null).slice(0, 8), src: x }; };

    /** Tous les monstres de l'édition de la table. Le fichier n'est lu qu'une fois. */
    M.monstres = async () => {
        const an = M.edition === '5.5e' ? '2024' : '2014'; if (!listes[an]) { const r = await fetch(`../data/srd/${an}/fr/monsters.json`); if (!r.ok) throw new Error('monstres ' + r.status); listes[an] = (await r.json()).entries.map(x => convertir(x)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')); }
        return [...M.mesMonstres().map(x => convertir(x, true)), ...listes[an]];
    };

    /** La fenêtre pour en choisir un. prendre(monstre, combien). */
    M.choisirMonstre = async (prendre) => {
        const { ouvrir, champ, fermer } = M.outils; ouvrir('Ajouter un monstre', `${champ(['combien', 'Combien', 'number', 'min="1" max="20"'], { combien: 1 })}<input id="quelle-bete" type="search" placeholder="Gobelin, dragon, loup…" aria-label="Chercher un monstre" autocomplete="off"><div id="betes"><p class="pale">Je cherche les monstres…</p></div><p class="pale licence">Monstres du SRD ${M.edition === '5e' ? '5.1' : '5.2.1'}, © Wizards of the Coast LLC, licence CC-BY-4.0.</p>`, { garder: 'Fermer', fermer: '' });
        const c = document.getElementById('quelle-bete'), zone = document.getElementById('betes'); let L; if (innerWidth > 960) c.focus();
        try { L = await M.monstres(); } catch { zone.innerHTML = '<p>Impossible de lire les monstres du jeu. Vérifie ta connexion. En attendant, « Quelqu’un d’autre » marche toujours.</p>'; return; }
        if (!zone.isConnected) return; let max = 60;
        const voir = () => { const q = plat(c.value.trim()), r = L.filter(b => plat(b.nom).includes(q) || plat(b.type).includes(q)).sort((a, b) => plat(b.nom).startsWith(q) - plat(a.nom).startsWith(q));
            zone.innerHTML = r.slice(0, max).map(b => `<button type="button" class="bete" data-bete="${L.indexOf(b)}"><span class="nom">${esc(b.nom)}</span><span class="pale">${b.mien ? 'Ta création, ' : ''}${b.fpd ? `puissance ${esc(b.fpd)}, ` : ''}CA ${b.ca}, ${b.pv} PV</span></button>`).join('') + (r.length > max ? bouton('data-suite="1"', `Voir la suite (${r.length - max})`, 'bb-lien suite') : '') || '<p class="pale">Aucun monstre de ce nom.</p>'; };
        zone.onclick = (e) => { if (e.target.closest('[data-suite]')) { max += 80; return voir(); } const b = e.target.closest('.bete'); if (!b) return; const n = Math.max(1, Math.min(20, +document.querySelector('#fenetre [name=combien]').value || 1)); prendre(L[+b.dataset.bete], n); fermer(); M.dessiner(); };
        c.oninput = () => { max = 60; voir(); zone.scrollTop = 0; }; c.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); zone.querySelector('.bete')?.click(); } }; voir();
    };

    /** Toute la fiche d'un monstre, à lire pendant le combat. */
    M.lireMonstre = async (nom) => {
        let b; try { b = (await M.monstres()).find(x => x.nom === nom); } catch { /* dit plus bas */ } if (!b) { M.outils.annoncer('Fiche introuvable', null, 'Ce monstre n’est plus dans ta liste, ou la connexion manque.'); return M.dessiner(); }
        const x = b.src, ligne = (t, v) => v ? `<p><b>${t} :</b> ${esc(v)}</p>` : '', groupe = (t, l, intro) => l?.length ? `<h3>${t}</h3>${intro ? `<p class="pale">${esc(intro)}</p>` : ''}${l.map(a => `<p><b>${esc(a.name || '')}.</b> ${esc(texte(a))}</p>`).join('')}` : '';
        M.outils.ouvrir(esc(b.nom), `<p class="pale">${esc([x.type, x.size && 'taille ' + x.size, x.alignment].filter(Boolean).join(', '))}</p>
            <div class="chiffres-mj">${[['CA', x.ac], ['Points de vie', x.hp], ['Vitesse', x.speed], ['Puissance', b.fpd]].filter(y => y[1]).map(([t, n]) => `<span><b${String(n).length > 6 ? ' class="long"' : ''}>${esc(n)}</b><small>${t}</small></span>`).join('')}</div>
            <div class="scores-mj">${M.CARACS.map(([k, t]) => { const n = nb(x.abilities?.[k]) || 10; return `<span><small>${t}</small><b>${M.signe(Math.floor((n - 10) / 2))}</b><em>${n}</em></span>`; }).join('')}</div>
            ${ligne('Sauvegardes', x.saves)}${ligne('Compétences', x.skills)}${ligne('Vulnérabilités', x.vulnerabilities)}${ligne('Résistances', x.resistances)}${ligne('Immunités', x.immunities)}${ligne('Immunités aux états', x.condition_immunities)}${ligne('Sens', x.senses)}${ligne('Langues', x.languages)}${ligne('Équipement', x.gear)}
            ${groupe('Traits', x.traits)}${groupe('Actions', x.actions)}${groupe('Actions bonus', x.bonus_actions)}${groupe('Réactions', x.reactions)}${groupe('Actions légendaires', x.legendary_actions, x.legendary_intro)}`, { garder: 'Fermer', fermer: '' });
        const fen = document.getElementById('fenetre'); fen.classList.add('large'); fen.scrollTop = 0;
    };
})();
