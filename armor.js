// =====================================================
// armor.js — Armure & classe d'armure
//
// Range les armures d'un personnage et écrit sa CA dans les cases de la fiche.
// Se sert ici : le créateur d'objets et l'assistant de création. La fenêtre où
// l'on choisit ce qu'on porte est dans fiche/. Les résistances, immunités et
// vulnérabilités du personnage, plus celles que confèrent les armures portées,
// alimentent les trois champs « Défenses » de la fiche.
//
// Données, par personnage (clé `dnd-armor`, via window.SheetStore) :
//   { auto, unarmored: 'base'|'barbarian'|'monk'|'custom', customBase,
//     misc: [{ label, value }], armors: [Armure], defenses: { resist, immune, vuln } }
//   Armure : { id, name, kind: 'light'|'medium'|'heavy'|'shield', base, dexMax,
//              isMagic, magic, equipped, strMin, stealthDis,
//              resist[], immune[], vuln[], notes, srdId }
// Tant que le widget n'a jamais servi, rien n'est écrit : une CA saisie à la
// main avant cette version reste intacte.
// =====================================================
(function () {
    'use strict';

    const KEY = 'dnd-armor';

    const SRD_KIND = { Light: 'light', Medium: 'medium', Heavy: 'heavy', Shield: 'shield' };
    const UNARMORED = {
        base:      { label: 'Sans armure',                    formule: '10 + Dex' },
        barbarian: { label: 'Défense sans armure (Barbare)',  formule: '10 + Dex + Con, bouclier permis' },
        monk:      { label: 'Défense sans armure (Moine)',    formule: '10 + Dex + Sag, sans bouclier' },
        sorcerer:  { label: 'Défense sans armure (Ensorceleur)', formule: '10 + Dex + Cha, bouclier permis' },
        bard:      { label: 'Défense sans armure (Barde)',    formule: '10 + Dex + Cha, sans bouclier' },
        custom:    { label: 'Base personnalisée',             formule: 'base + Dex — Armure du mage : 13' }
    };
    // [clé des données, champ de la fiche, libellé, effet]
    const DEF = [
        ['resist', 'dmg-resist', '🛡️ Résistances', 'moitié des dégâts'],
        ['immune', 'dmg-immune', '✨ Immunités', 'aucun dégât'],
        ['vuln', 'dmg-vulnerable', '💥 Vulnérabilités', 'double des dégâts']
    ];

    const $ = (id) => document.getElementById(id);

    const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

    const splitList = (s) => String(s || '').split(/[,;]/).map(x => x.trim()).filter(Boolean);
    const uniq = (arr) => {
        const seen = new Set();
        return arr.filter(x => { const k = fold(x); if (!k || seen.has(k)) return false; seen.add(k); return true; });
    };
    const val = (id) => ($(id) || {}).value || '';

    const sameSlot = (a, b) => (a.kind === 'shield') === (b.kind === 'shield');

    // ---------- Données ----------
    const store = () => (window.SheetStore && window.SheetStore.get ? window.SheetStore : null);
    const hasData = () => { const s = store(); return !!(s && s.get(KEY)); };

    function load() {
        const s = store();
        const raw = s ? s.get(KEY) : null;
        const d = Object.assign({
            auto: false, unarmored: 'base', customBase: 13, misc: [], armors: [],
            // Premier usage : les défenses déjà saisies sur la fiche sont reprises.
            defenses: { resist: splitList(val('dmg-resist')), immune: splitList(val('dmg-immune')), vuln: splitList(val('dmg-vulnerable')) }
        }, raw && typeof raw === 'object' ? raw : {});
        d.armors = Array.isArray(d.armors) ? d.armors : [];
        d.misc = Array.isArray(d.misc) ? d.misc : [];
        d.defenses = Object.assign({ resist: [], immune: [], vuln: [] }, d.defenses || {});
        return d;
    }
    function save(d) { const s = store(); if (s) s.set(KEY, d); }

    function newArmor(o) {
        return Object.assign({
            id: 'arm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            name: '', kind: 'light', base: 11, dexMax: null, isMagic: false, magic: 0, equipped: false,
            strMin: '', stealthDis: false, resist: [], immune: [], vuln: [], notes: ''
        }, o);
    }
    /** Une armure du SRD (2014 ou 2024, même forme) -> entrée du widget. */
    function fromSrd(e) {
        const ac = e.armor_class || {};
        const kind = SRD_KIND[e.armor_category] || 'light';
        return newArmor({
            name: e.name, kind, srdId: e.id,
            base: ac.base != null ? ac.base : (kind === 'shield' ? 2 : 10),
            dexMax: kind === 'medium' ? (ac.max_bonus != null ? ac.max_bonus : 2) : null,
            strMin: e.str_minimum || '', stealthDis: !!e.stealth_disadvantage,
            isMagic: !!e.magic_bonus, magic: e.magic_bonus || 0, resist: e.resist || []
        });
    }

    // ---------- Calcul ----------
    function granted(d, k) {
        return d.armors.filter(a => a.equipped).flatMap(a => Array.isArray(a[k]) ? a[k] : splitList(a[k]));
    }
    const effective = (d, k) => uniq([...(d.defenses[k] || []), ...granted(d, k)]);

    // Le calcul lui-même vit dans le moteur commun (calcul.js) : la CA, ses
    // sources et ses avertissements sortent du même endroit que les compétences
    // et les attaques. Ce widget ne fait que les montrer.
    function compute(d) {
        const r = window.Calcul.ca(d);
        return {
            total: r.total,
            parts: r.sources.map(s => ({ label: s.libelle, value: s.valeur, base: !!s.base })),
            warn: r.avertissements, body: r.armure, shield: r.bouclier
        };
    }

    // ---------- Écriture sur la fiche ----------
    let writing = false;   // nos propres événements ne doivent pas passer pour une saisie
    function setInput(id, v) {
        const el = $(id);
        if (!el || String(el.value) === String(v)) return;
        writing = true;
        try { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
        finally { writing = false; }
    }
    function setCheck(id, on) {
        const el = $(id);
        if (!el || el.checked === on) return;
        writing = true;
        try { el.checked = on; el.dispatchEvent(new Event('change', { bubbles: true })); }
        finally { writing = false; }
    }
    function applyToSheet(d) {
        if (d.auto) {
            const r = compute(d);
            setInput('armor-class', r.total);
            setCheck('has-shield', !!r.shield);
        }
        DEF.forEach(([k, field]) => setInput(field, effective(d, k).join(', ')));
    }

    // ---------- La fiche bouge : on suit ----------
    function onSheetEvent(e) {
        if (writing || !hasData()) return;
        const t = e.target;
        if (!t || !t.id) return;
        if (t.classList.contains('stat-score') || /^prof-armor-/.test(t.id)) {
            const d = load();
            if (d.auto) applyToSheet(d);
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.body.addEventListener('input', onSheetEvent);
        document.body.addEventListener('change', onSheetEvent);
        // Après le chargement de la fiche par script.js : on remet la CA à jour.
        setTimeout(() => { if ($('armor-class') && hasData()) applyToSheet(load()); }, 400);
    });

    window.ArmorWidget = {
        /** Ajoute des armures (entrées SRD ou objets). `equip` porte la première de chaque
         *  sorte si rien n'est déjà porté ; `auto` active le calcul de la CA. */
        add(entries, opts) {
            const o = opts || {};
            const d = load();
            (entries || []).forEach(x => {
                if (!x) return;
                const a = x.armor_class ? fromSrd(x) : newArmor(x);
                d.armors.push(a);
                if (o.porter) {                      // remplace celle qui était portée
                    d.armors.forEach(x => { if (sameSlot(x, a)) x.equipped = x === a; });
                    d.auto = true;
                }
                if (o.equip && !d.armors.some(y => y !== a && y.equipped && sameSlot(y, a))) a.equipped = true;
            });
            if (o.auto) d.auto = true;
            if (o.unarmored && UNARMORED[o.unarmored]) d.unarmored = o.unarmored;
            save(d);
            applyToSheet(d);
        },
        refresh: () => { if (hasData()) applyToSheet(load()); }
    };
})();
