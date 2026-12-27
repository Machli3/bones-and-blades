// Applique une comparaison à un personnage, et sait revenir en arrière.
import { MODULE, marque, dePartie } from './comparer.mjs';

const { ForcedReplacement, ForcedDeletion } = foundry.data.operators;
const ACTIVITE = 'bonesblades00000';                    // la seule activité que le site écrit : celles ajoutées dans Foundry restent
/** Une image que personne n'a choisie : celle que Foundry met tout seul. */
const parDefaut = (src) => !src || /(^|\/)icons\/svg\//.test(src);
const copies = new Map();                               // personnage → son état d'avant la mise à jour (jusqu'au rechargement de Foundry)

export const peutAnnuler = (acteur) => copies.has(acteur.uuid);

/** Les cases d'un objet, prêtes à être écrites sur celui qui existe déjà. */
function changements({ ancien, neuf }, partie) {
    const system = foundry.utils.deepClone(neuf.system), avait = !!ancien.system.activities?.[ACTIVITE], a = system.activities?.[ACTIVITE];
    if (!partie) { delete system.uses?.spent; delete system.hd?.spent; }
    delete system.activities;
    if (a) system.activities = { [ACTIVITE]: ForcedReplacement.create(a) };
    else if (avait) system.activities = { [ACTIVITE]: ForcedDeletion.create() };
    return { _id: ancien._id, name: neuf.name, system, flags: { [MODULE]: marque(neuf) } };
}

/** Seulement les cases du personnage qui ont changé sur le site depuis la dernière fois. */
function changementsActeur(acteur, source, ids, partie) {
    const system = foundry.utils.deepClone(source.system), d = system.details;
    for (let n = 1; n <= 9; n++) system.spells['spell' + n] ??= { override: null };      // un emplacement retiré sur le site
    for (const k of ['originalClass', 'race', 'background']) if (d[k]) d[k] = ids[d[k]] ?? d[k];
    const cases = foundry.utils.flattenObject(system), avant = marque(acteur)?.dernier || {}, dernier = {}, neuf = {};
    for (const [k, v] of Object.entries(cases)) {
        const texte = JSON.stringify(v ?? null);
        if (dePartie(k)) { if (partie) neuf['system.' + k] = v; continue; }
        dernier[k.replaceAll('.', '/')] = texte;
        if (avant[k.replaceAll('.', '/')] !== texte) neuf['system.' + k] = v;
    }
    return { neuf, dernier };
}

/** Range le portrait dans les fichiers de Foundry. Rend son adresse, ou rien si la personne n'a pas le droit d'envoyer un fichier. */
async function envoyerPortrait(image, nom) {
    const m = /^data:image\/(png|jpe?g|webp|gif);base64,/.exec(image || '');
    if (!m || !game.user.can('FILES_UPLOAD')) return '';
    const FP = foundry.applications.apps.FilePicker.implementation, octets = await (await fetch(image)).blob();
    const fichier = new File([octets], `${nom.slugify({ strict: true }) || 'personnage'}-${foundry.utils.randomID(6)}.${m[1].replace('jpeg', 'jpg')}`, { type: octets.type });
    try { await FP.createDirectory('data', MODULE); } catch { /* il existe déjà */ }
    try { return (await FP.upload('data', MODULE, fichier, {}, { notify: false }))?.path || ''; } catch { return ''; }
}

/** Met `acteur` à jour. options : { partie, retirer }. */
export async function appliquer(acteur, source, plan, options) {
    copies.set(acteur.uuid, acteur.toObject());
    const ids = { ...plan.ids }, creer = [];
    const preparer = (s, id) => { const o = foundry.utils.deepClone(s); if (s._id) ids[s._id] = id; o._id = id; return o; };
    plan.ajouter.forEach(s => creer.push(preparer(s, foundry.utils.randomID())));
    // Un objet rangé change de genre quand on l'équipe : il est refait, avec la même identité et son image.
    plan.remplacer.forEach(({ ancien, neuf }) => creer.push({ ...preparer(neuf, ancien._id), img: ancien.img, sort: ancien.sort, folder: ancien.folder }));

    const partis = [...plan.remplacer.map(x => x.ancien._id), ...(options.retirer ? plan.retirer.map(i => i._id) : [])];
    if (partis.length) await acteur.deleteEmbeddedDocuments('Item', partis);
    if (creer.length) await acteur.createEmbeddedDocuments('Item', creer, { keepId: true });
    const retouches = [
        ...plan.modifier.map(x => changements(x, options.partie)),
        ...plan.lier.map(({ ancien, neuf }) => ({ _id: ancien._id, flags: { [MODULE]: marque(neuf) } })),
        ...(options.partie ? plan.reserves.map(({ ancien, neuf }) => ({ _id: ancien._id, system: neuf.type === 'class' ? { hd: { spent: neuf.system.hd.spent } } : { uses: { spent: neuf.system.uses.spent } } })) : [])
    ];
    if (retouches.length) await acteur.updateEmbeddedDocuments('Item', retouches);

    const { neuf, dernier } = changementsActeur(acteur, source, ids, options.partie), portrait = source.bonesblades?.portrait;
    if (portrait && parDefaut(acteur.img)) {
        const adresse = await envoyerPortrait(portrait, source.name);
        if (adresse) { neuf.img = adresse; if (parDefaut(acteur.prototypeToken.texture.src)) neuf['prototypeToken.texture.src'] = adresse; }
    }
    neuf.name = source.name;
    neuf[`flags.${MODULE}`] = ForcedReplacement.create({ ...marque(source), dernier });
    await acteur.update(neuf);
}

/** Crée un personnage neuf à partir de l'export. */
export async function creer(source) {
    const { items, bonesblades, ...reste } = source;
    const acteur = await Actor.implementation.create({ name: source.name, type: 'character', prototypeToken: reste.prototypeToken });
    if (!acteur) return null;
    const plan = { ajouter: items, modifier: [], remplacer: [], lier: [], reserves: [], retirer: [], ids: {} };
    await appliquer(acteur, source, plan, { partie: true, retirer: false });
    copies.delete(acteur.uuid);
    return acteur;
}

/** Remet le personnage comme avant la dernière mise à jour. */
export async function annuler(acteur) {
    const avant = copies.get(acteur.uuid); if (!avant) return false;
    await acteur.deleteEmbeddedDocuments('Item', acteur.items.map(i => i.id));
    await acteur.createEmbeddedDocuments('Item', avant.items, { keepId: true });
    await acteur.update({ name: avant.name, img: avant.img, 'prototypeToken.texture.src': avant.prototypeToken.texture.src, system: ForcedReplacement.create(avant.system), flags: ForcedReplacement.create(avant.flags) });
    copies.delete(acteur.uuid);
    return true;
}
