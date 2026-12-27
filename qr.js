// =====================================================
// qr.js — un QR code dessiné ici même, sans service extérieur.
//   QR.svg('https://…')   rend le dessin, prêt à poser dans la page.
// Niveau de correction L (le plus lisible à l'écran), versions 1 à 40, texte en octets.
// =====================================================
(function () {
    'use strict';
    // Pour chaque version : octets de correction par bloc, nombre de blocs.
    const CORR = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
    const BLOCS = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25];

    /** Combien de cases portent des données dans cette version. */
    function cases(v) {
        let n = (16 * v + 128) * v + 64;
        if (v >= 2) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36; }
        return n;
    }
    const donnees = (v) => Math.floor(cases(v) / 8) - CORR[v] * BLOCS[v];

    // ---------- La correction d'erreurs (Reed-Solomon) ----------
    function fois(x, y) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; }
    function diviseur(n) {
        const r = new Array(n).fill(0); r[n - 1] = 1;
        for (let i = 0, racine = 1; i < n; i++, racine = fois(racine, 2)) for (let j = 0; j < n; j++) { r[j] = fois(r[j], racine); if (j + 1 < n) r[j] ^= r[j + 1]; }
        return r;
    }
    function reste(d, div) {
        const r = div.map(() => 0);
        d.forEach(b => { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= fois(c, f); }); });
        return r;
    }

    /** Le texte devenu une suite d'octets, blocs mélangés et correction comprise. */
    function octets(texte) {
        const t = [...new TextEncoder().encode(texte)];
        let v = 1; while (v <= 40 && 4 + (v < 10 ? 8 : 16) + t.length * 8 > donnees(v) * 8) v++;
        if (v > 40) return null;
        const bits = [], mettre = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); };
        mettre(4, 4); mettre(t.length, v < 10 ? 8 : 16); t.forEach(b => mettre(b, 8));
        const max = donnees(v) * 8; mettre(0, Math.min(4, max - bits.length)); mettre(0, (8 - bits.length % 8) % 8);
        for (let b = 0xEC; bits.length < max; b ^= 0xEC ^ 0x11) mettre(b, 8);
        const d = []; for (let i = 0; i < bits.length; i += 8) d.push(parseInt(bits.slice(i, i + 8).join(''), 2));
        const nb = BLOCS[v], corr = CORR[v], brut = Math.floor(cases(v) / 8), courts = nb - brut % nb, long = Math.floor(brut / nb), div = diviseur(corr), blocs = [];
        for (let i = 0, k = 0; i < nb; i++) { const x = d.slice(k, k + long - corr + (i < courts ? 0 : 1)); k += x.length; const c = reste(x, div); if (i < courts) x.push(null); blocs.push(x.concat(c)); }
        const out = []; for (let i = 0; i < blocs[0].length; i++) blocs.forEach(b => { if (b[i] !== null) out.push(b[i]); });
        return { v, out };
    }

    const MASQUES = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
        (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

    /** La grille : grille[y][x] vaut vrai pour une case noire. */
    function grille(texte) {
        const o = octets(texte); if (!o) return null;
        const { v, out } = o, n = v * 4 + 17, g = Array.from({ length: n }, () => new Array(n).fill(false)), fixe = Array.from({ length: n }, () => new Array(n).fill(false));
        const poser = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) { g[y][x] = !!on; fixe[y][x] = true; } };
        for (let i = 0; i < n; i++) { poser(6, i, i % 2 === 0); poser(i, 6, i % 2 === 0); }
        [[3, 3], [n - 4, 3], [3, n - 4]].forEach(([cx, cy]) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); poser(cx + dx, cy + dy, d !== 2 && d !== 4); } });
        if (v > 1) {
            const nb = Math.floor(v / 7) + 2, pas = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (nb * 2 - 2)) * 2, pos = [6];
            for (let p = n - 7; pos.length < nb; p -= pas) pos.splice(1, 0, p);
            pos.forEach((x, i) => pos.forEach((y, j) => { if ((!i && !j) || (!i && j === nb - 1) || (i === nb - 1 && !j)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) poser(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
        }
        const format = (m) => {
            const d = 1 << 3 | m; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
            const b = (d << 10 | r) ^ 0x5412, bit = (i) => (b >>> i) & 1;
            for (let i = 0; i <= 5; i++) poser(8, i, bit(i)); poser(8, 7, bit(6)); poser(8, 8, bit(7)); poser(7, 8, bit(8)); for (let i = 9; i < 15; i++) poser(14 - i, 8, bit(i));
            for (let i = 0; i < 8; i++) poser(n - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) poser(8, n - 15 + i, bit(i)); poser(8, n - 8, 1);
        };
        format(0);
        if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = v << 12 | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3); poser(a, c, (b >>> i) & 1); poser(c, a, (b >>> i) & 1); } }
        let k = 0;
        for (let droite = n - 1; droite >= 1; droite -= 2) {
            if (droite === 6) droite = 5;
            for (let h = 0; h < n; h++) for (let j = 0; j < 2; j++) { const x = droite - j, y = ((droite + 1) & 2) === 0 ? n - 1 - h : h; if (!fixe[y][x] && k < out.length * 8) { g[y][x] = !!((out[k >>> 3] >>> (7 - (k & 7))) & 1); k++; } }
        }
        const masquer = (m) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixe[y][x] && MASQUES[m](x, y) === 0) g[y][x] = !g[y][x]; };
        // Le meilleur masque : celui qui évite les grands aplats, que les téléphones lisent mal.
        const note = () => {
            let s = 0, noirs = 0; const lire = [(a, b) => g[a][b], (a, b) => g[b][a]];
            lire.forEach(f => { for (let a = 0; a < n; a++) { let suite = 0, avant = null, ligne = ''; for (let b = 0; b < n; b++) { const c = f(a, b); ligne += c ? 1 : 0; if (c === avant) { suite++; if (suite === 5) s += 3; else if (suite > 5) s++; } else { avant = c; suite = 1; } } s += 40 * ((ligne.match(/(?=10111010000)/g) || []).length + (ligne.match(/(?=00001011101)/g) || []).length); } });
            for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (g[y][x]) noirs++; if (x && y && g[y][x] === g[y][x - 1] && g[y][x] === g[y - 1][x] && g[y][x] === g[y - 1][x - 1]) s += 3; }
            return s + 10 * Math.floor(Math.abs(noirs * 20 - n * n * 10) / (n * n));
        };
        let mieux = 0, min = Infinity; for (let m = 0; m < 8; m++) { masquer(m); format(m); const s = note(); if (s < min) { min = s; mieux = m; } masquer(m); }
        masquer(mieux); format(mieux);
        return g;
    }

    /** Le dessin. Toujours sombre sur clair, avec sa marge : un téléphone le lit aussi en thème Cuir. '' si le texte est trop long. */
    function svg(texte, nom = 'QR code') {
        const g = grille(texte); if (!g) return '';
        const n = g.length + 8, d = g.map((l, y) => l.map((c, x) => c ? `M${x + 4} ${y + 4}h1v1h-1z` : '').join('')).join('');
        return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="${nom}" shape-rendering="crispEdges"><path fill="#f6ecd2" d="M0 0h${n}v${n}H0z"/><path fill="#2a1d12" d="${d}"/></svg>`;
    }
    window.QR = { svg, grille };
})();
