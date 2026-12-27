// Peint un petit dessin : chaque couche (matière + forme) prend du volume, de la lumière et une ombre,
// puis passe sous le pinceau des trophées (tools/trophees/peinture.glsl). Tourne dans la page de peindre.mjs.
window.Moteur = function (peinture, S) {
    const U = S / 32, N = S * S;
    // couleur, brillant (0 à 1), lumière propre
    const MATIERES = {
        or: [[222, 156, 52], .9], laiton: [[176, 116, 48], .7], acier: [[158, 172, 190], .95], fer: [[96, 104, 118], .7], bois: [[138, 84, 44], .2], cuir: [[150, 78, 40], .3],
        noir: [[58, 50, 60], .4], os: [[226, 210, 176], .35], papier: [[232, 210, 164], .1], pierre: [[140, 134, 130], .15], peau: [[222, 164, 122], .25], blanc: [[238, 232, 222], .3],
        rouge: [[184, 44, 36], .45], sang: [[128, 22, 30], .5], orange: [[224, 112, 34], .4], jaune: [[240, 192, 70], .4], vert: [[84, 140, 58], .3], sapin: [[42, 94, 66], .3], bleu: [[50, 104, 178], .45], nuit: [[44, 56, 110], .35], ciel: [[120, 186, 220], .5],
        violet: [[122, 66, 164], .45], rose: [[210, 96, 126], .4], brun: [[96, 58, 36], .2], roux: [[176, 84, 32], .2], gris: [[112, 110, 118], .2], encre: [[44, 28, 26], .1],
        feu: [[250, 128, 30], .1, .75], braise: [[255, 214, 96], .1, 1], lueur: [[190, 226, 255], .1, .9], magie: [[196, 130, 255], .1, .8], poison: [[150, 220, 70], .3, .6], verre: [[166, 206, 214], 1]
    };
    const toile = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true }); };
    const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const bruit = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g; };
    const grain = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i % S) / U, y = (i / S | 0) / U; grain[i] = bruit(x * .45, y * .45) * .6 + bruit(x * 1.3 + 9, y * 1.3) * .4 - .5; }
    const A = toile(), B = toile();
    /** La forme en blanc ; `gros` l'épaissit (le trait d'encre autour). */
    function forme([, d, o = {}], gros) {
        A.setTransform(1, 0, 0, 1, 0, 0); A.clearRect(0, 0, S, S); A.fillStyle = A.strokeStyle = '#fff'; A.lineJoin = A.lineCap = 'round';
        const p = new Path2D(d);
        for (const m of o.sym ? [1, -1] : [1]) {
            A.setTransform(U * m, 0, 0, U, m < 0 ? S : 0, 0); if (o.rot) { A.translate(16, 16); A.rotate(o.rot * Math.PI / 180); A.translate(-16, -16); }
            if (o.t) { A.lineCap = o.bout || 'round'; A.lineWidth = o.t + gros * 2; A.stroke(p); } else { A.fill(p, o.trou ? 'evenodd' : 'nonzero'); if (gros) { A.lineWidth = gros * 2; A.stroke(p); } }
        }
        return A.canvas;
    }
    const lire = (c, flou) => { B.clearRect(0, 0, S, S); B.filter = flou ? `blur(${flou * U}px)` : 'none'; B.drawImage(c, 0, 0); B.filter = 'none'; const d = B.getImageData(0, 0, S, S).data, r = new Float32Array(N); for (let i = 0; i < N; i++) r[i] = d[i * 4 + 3] / 255; return r; };
    function composer(couches) {
        const C = new Float32Array(N * 4);     // couleurs déjà multipliées par l'opacité
        const poser = (i, r, g, b, a) => { const k = i * 4, q = 1 - a; C[k] = C[k] * q + r * a; C[k + 1] = C[k + 1] * q + g * a; C[k + 2] = C[k + 2] * q + b * a; C[k + 3] = C[k + 3] * q + a; };
        for (const c of couches) {
            const [mat, , o = {}] = c, [base, gloss, clair = 0] = MATIERES[mat], fin = o.encre == null ? .5 : o.encre, gonfle = o.v == null ? 1 : o.v;
            if (clair > .7) { const g = lire(forme(c, .4), 1.5); for (let i = 0; i < N; i++) poser(i, base[0] / 255, base[1] / 255, base[2] / 255, g[i] * .45); }
            if (fin) { const bord = lire(forme(c, fin), .08), om = lire(forme(c, 0), .9); for (let i = 0; i < N; i++) { const j = i - Math.round(U * .7) * S - Math.round(U * .5), a = j > 0 ? om[j] * .5 * (1 - clair) : 0; if (a > .01 && C[i * 4 + 3] > 0) { const k = i * 4, q = 1 - a; C[k] *= q; C[k + 1] *= q; C[k + 2] *= q * 1.02; }
                const e = bord[i]; if (e) clair > .5 ? poser(i, .62, .2, .06, e * .8) : poser(i, .13, .075, .07, e); } }
            const f = forme(c, 0), m = lire(f, 0), H1 = lire(f, .35), H2 = lire(f, 1), H3 = lire(f, 2.2);
            const H = new Float32Array(N); for (let i = 0; i < N; i++) H[i] = m[i] * (H1[i] * .35 + H2[i] * 1.1 + H3[i] * 2.2) * gonfle;
            for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
                const i = y * S + x, a = m[i]; if (a < .004) continue;
                let nx = -(H[i + 1] - H[i - 1]) * U * .55, ny = -(H[i + S] - H[i - S]) * U * .55; const q = grain[i]; nx += q * .22; ny += q * .16; const l = Math.hypot(nx, ny, 1); nx /= l; ny /= l; const nz = 1 / l;
                const d = Math.max(0, nx * -.52 + ny * -.62 + nz * .59), sp = Math.pow(Math.max(0, nx * -.33 + ny * -.4 + nz * .855), 6 + 40 * gloss) * gloss * .75, rebond = Math.max(0, nx * .5 + ny * .7) * .16;
                const v = (.24 + d * 1.05) * (1 - clair) + clair * (.82 + .3 * m[i] * H3[i]), ch = 1 + q * .28, t = Math.min(1, d * 1.3);
                const R = [base[0] * (.98 + .04 * t), base[1] * (.9 + .12 * t), base[2] * (1.12 - .16 * t)].map(k => Math.min(1.15, k / 255 * v * ch));
                poser(i, Math.min(1, R[0] + sp + rebond * .9), Math.min(1, R[1] + sp * .94 + rebond * .55), Math.min(1, R[2] + sp * .8 + rebond * .4), a * (o.a || 1));
            }
        }
        return C;
    }
    // ---------- Le pinceau ----------
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true }); g.getExtension('EXT_color_buffer_float');
    const P = g.createProgram(); for (const [ty, s] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'], [g.FRAGMENT_SHADER, peinture]]) { const x = g.createShader(ty); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(x)); g.attachShader(P, x); } g.linkProgram(P); g.useProgram(P);
    const T = [0, 0, 0, 0].map(() => { const t = g.createTexture(), f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA16F, S, S); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f }; });
    const u = (n) => g.getUniformLocation(P, n), lier = (t, n) => { g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, t); };
    g.viewport(0, 0, S, S); g.uniform2f(u('R'), S, S); g.uniform1i(u('s'), 0); g.uniform1i(u('tens'), 1);
    /** Rend une toile S×S, le dessin peint. */
    return function peindre(couches) {
        const C = composer(couches), D = new Float32Array(N * 4); for (let y = 0; y < S; y++) D.set(C.subarray(y * S * 4, (y + 1) * S * 4), (S - 1 - y) * S * 4);
        lier(T[0].t, 0); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, S, S, g.RGBA, g.FLOAT, D);
        for (const [passe, de, vers] of [[0, 0, 1], [1, 1, 2], [2, 2, 1], [3, 0, 2], [4, 2, 3]]) { lier(T[de].t, 0); lier(passe > 2 ? T[1].t : null, 1); g.uniform1i(u('passe'), passe); g.bindFramebuffer(g.FRAMEBUFFER, passe === 4 ? null : T[vers].f); g.drawArrays(g.TRIANGLES, 0, 3); }
        return cv;
    };
};
