// Compare un export du site avec un personnage de Foundry. Ne modifie rien : rend seulement la liste de ce qui changerait.
export const MODULE = 'bones-and-blades';

const FAMILLES = { weapon: 'arme', spell: 'sort', feat: 'capacite', class: 'classe', subclass: 'sous-classe', race: 'race', background: 'historique' };
const famille = (type) => FAMILLES[type] || 'objet';
const plat = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const marque = (doc) => doc.flags?.[MODULE] || null;

/** Ce qui bouge pendant une partie : on ne le remplace que si la personne le demande. */
const PARTIE = [/^currency\./, /^attributes\.hp\.(value|temp)$/, /^attributes\.death\./, /^attributes\.(exhaustion|inspiration)$/, /^spells\.\w+\.value$/];
export const dePartie = (chemin) => PARTIE.some(r => r.test(chemin));

/** Combien d'utilisations (ou de dés de vie) sont dépensées. */
export const depense = (system) => system?.uses?.spent ?? system?.hd?.spent ?? 0;

/** Lit le texte d'un fichier. Une erreur porte un message à montrer tel quel. */
export function lireExport(texte) {
    let o; try { o = JSON.parse(texte); } catch { throw new Error('Ce fichier n’est pas un export de Bones & Blades.'); }
    if (o?.format === 'bones-and-blades/character') throw new Error('C’est la copie complète de la fiche, faite pour le site. Sur le site, choisis plutôt « Personnage pour Foundry VTT ».');
    if (o?.type !== 'character' || !o.system || !Array.isArray(o.items) || !marque(o)) throw new Error('Ce fichier n’est pas un export de Bones & Blades pour Foundry.');
    if (!(marque(o).version >= 3) || o.items.some(i => !marque(i)?.cle)) throw new Error('Cet export est trop ancien. Recharge le site (Ctrl+F5), puis exporte de nouveau ton personnage.');
    return o;
}

/**
 * Que faire de chaque objet ? `acteur` : les données du personnage de Foundry ; `source` : l'export.
 * Un objet retouché dans Foundry n'est remplacé que s'il a changé sur le site depuis la dernière fois.
 */
export function comparer(acteur, source) {
    const plan = { ajouter: [], modifier: [], remplacer: [], lier: [], reserves: [], retirer: [], garder: [], pareils: 0, ids: {} };
    const connus = new Map(), libres = [];
    for (const i of acteur.items) { const c = marque(i)?.cle; if (c && !connus.has(c)) connus.set(c, i); else libres.push(i); }
    const ancien = marque(acteur) && !(marque(acteur).version >= 3);      // importé avec un vieil export : ses objets sont à nous, mais sans marque

    for (const s of source.items) {
        const m = marque(s); let e = connus.get(m.cle), trouve = false;
        if (e) connus.delete(m.cle);
        else { const n = libres.findIndex(i => famille(i.type) === famille(s.type) && plat(i.name) === plat(s.name)); if (n >= 0) { [e] = libres.splice(n, 1); trouve = true; } }
        if (!e) {
            // Une seule espèce et un seul historique par personnage : ceux posés dans Foundry restent.
            const seul = ['race', 'background'].includes(s.type) && libres.find(i => i.type === s.type);
            if (seul) { plan.garder.push(seul); plan.ids[s._id] = seul._id; } else plan.ajouter.push(s);
            continue;
        }
        if (s._id) plan.ids[s._id] = e._id;
        const duo = { ancien: e, neuf: s };
        if (trouve && !ancien) plan.lier.push(duo);
        else if (e.type !== s.type) plan.remplacer.push(duo);
        else if (trouve || marque(e).empreinte !== m.empreinte) plan.modifier.push(duo);
        else { plan.pareils++; if (depense(e.system) !== depense(s.system)) plan.reserves.push(duo); }
    }
    plan.retirer = [...connus.values()];
    // Une classe posée dans Foundry, en plus de celles du site, fausserait le niveau.
    plan.classesEnTrop = libres.filter(i => i.type === 'class');
    return plan;
}
