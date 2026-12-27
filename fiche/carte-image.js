// Une carte des arcanes en image : l'avers et le revers côte à côte, prêts à envoyer aux amis.
// Tout est dessiné ici, dans le navigateur : rien ne part sur internet.
(function () {
    const L = 900, H = 1440, MARGE = 50, OR = '#b88a35', ENCRE = '#33200f';
    const TEINTES = { terre: ['#7c4a24', '#e9d7af', '#5b3417'], bronze: ['#2f6650', '#e4dbb4', '#1d4535'], nuit: ['#345a86', '#dfdcc8', '#1c3555'], pourpre: ['#8c2a44', '#efdcae', '#5a1428'] };
    const police = (n, i) => `${i ? 'italic ' : ''}${n}px "IM Fell English${i === false ? ' SC' : ''}", Georgia, serif`;
    const ouvrir = (src) => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = src; });

    /** Coupe un texte en lignes ; au-delà du nombre permis, la dernière finit par des points de suspension. */
    function lignes(c, texte, large, max = 9) {
        const l = ['']; String(texte).split(/\s+/).filter(Boolean).forEach(m => { const t = l[l.length - 1] ? l[l.length - 1] + ' ' + m : m; if (c.measureText(t).width > large && l[l.length - 1]) l.push(m); else l[l.length - 1] = t; });
        return l.length > max ? [...l.slice(0, max - 1), l[max - 1] + '…'] : l;
    }
    /** Écrit une ligne centrée, en la réduisant s'il le faut pour qu'elle tienne. */
    function ligne(c, texte, y, taille, large, couleur, genre) { let n = taille; do c.font = police(n, genre); while (c.measureText(texte).width > large && (n -= 2) > 16); c.fillStyle = couleur; c.fillText(texte, L / 2, y); }
    function papier(c, [, clair, bord]) {
        c.fillStyle = bord; c.beginPath(); c.roundRect(0, 0, L, H, 40); c.fill(); c.fillStyle = clair; c.beginPath(); c.roundRect(30, 30, L - 60, H - 60, 24); c.fill();
        const o = c.createRadialGradient(L / 2, H * .4, L * .35, L / 2, H * .45, H * .62); o.addColorStop(0, 'rgba(92,54,16,0)'); o.addColorStop(1, 'rgba(92,54,16,.4)'); c.fillStyle = o; c.fill();
        c.strokeStyle = OR; c.lineWidth = 6; c.beginPath(); c.roundRect(52, 52, L - 104, H - 104, 22); c.stroke();
    }
    function graver(c, g, x, y, cote, lavis) { c.save(); c.translate(x, y); c.scale(cote / 240, cote / 240); c.save(); c.translate(6, 5); c.globalAlpha = .7; c.fillStyle = lavis; c.fill(new Path2D(g[1])); c.restore(); c.fillStyle = '#2b190b'; c.fill(new Path2D(g[0])); c.restore(); }

    async function avers(c, x, t) {
        papier(c, t); ligne(c, x.chiffre, 170, 115, 500, t[2], false);
        const g = 110, h = 215, l = L - 220, b = 1120; c.save(); c.beginPath(); c.moveTo(g, b); c.lineTo(g, h + l / 2); c.arc(L / 2, h + l / 2, l / 2, Math.PI, 0); c.lineTo(g + l, b); c.closePath();
        const f = c.createRadialGradient(L / 2, 660, 60, L / 2, 660, 560); f.addColorStop(0, '#d9c48f'); f.addColorStop(1, t[0]); c.fillStyle = f; c.fill(); c.save(); c.clip();
        if (x.photo) { const i = await ouvrir(x.photo), z = Math.max(l / i.width, (b - h) / i.height); c.filter = 'sepia(.22) saturate(.92)'; c.drawImage(i, L / 2 - i.width * z / 2, (h + b) / 2 - i.height * z / 2, i.width * z, i.height * z); c.filter = 'none'; } else graver(c, x.gravure, L / 2 - 270, 400, 540, '#f0c35c');
        c.restore(); c.strokeStyle = t[2]; c.lineWidth = 10; c.stroke(); c.restore();
        if (x.photo) { c.fillStyle = t[1]; c.beginPath(); c.arc(745, 1080, 105, 0, 7); c.fill(); c.strokeStyle = t[2]; c.lineWidth = 9; c.stroke(); graver(c, x.gravure, 660, 995, 170, t[0]); }
        if (x.trophee) { c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 24; c.shadowOffsetY = 10; c.drawImage(await ouvrir(x.trophee), 40, 850, 340, 340); c.restore(); }
        ligne(c, x.titre, 1245, 105, x.photo ? 720 : 760, t[2], false); ligne(c, x.nom, 1335, 66, 760, ENCRE, true);
    }
    function revers(c, x, t) {
        papier(c, t); c.font = police(56, true); const mot = x.mot ? lignes(c, `« ${x.mot} »`, 700, 6) : []; let y = x.scores ? 210 : 420;
        ligne(c, `${x.chiffre}. ${x.titre}`, y, 88, 740, t[2], false); y += 95;
        if (x.scores) {
            ligne(c, x.classe, y, 64, 740, ENCRE); y += 105;
            x.scores.forEach(([k, v], i) => { const cx = 230 + (i % 3) * 220, cy = y + Math.floor(i / 3) * 165; c.fillStyle = t[2]; c.font = police(48, false); c.fillText(k, cx, cy); c.fillStyle = ENCRE; c.font = police(82); c.fillText(v, cx, cy + 78); }); y += 345;
            ligne(c, x.combat, y, 58, 740, ENCRE); y += 80; if (x.arme) { ligne(c, x.arme, y, 58, 740, ENCRE); y += 80; }
        }
        if (mot.length) { y += 15; c.strokeStyle = OR; c.lineWidth = 4; c.beginPath(); c.moveTo(300, y - 25); c.lineTo(600, y - 25); c.stroke(); y += 45; c.fillStyle = ENCRE; c.font = police(56, true); mot.forEach(m => { c.fillText(m, L / 2, y); y += 66; }); }
        ligne(c, x.date, H - 105, 44, 720, ENCRE, true);
    }

    /** x : chiffre, titre, matiere, gravure, photo, nom, classe, scores, combat, arme, mot, date. Rend un fichier PNG. */
    M.carteEnImage = async (x) => {
        await Promise.all([police(60), police(60, true), police(60, false)].map(p => document.fonts.load(p, 'Aé'))).catch(() => {});
        const t = TEINTES[x.matiere], toile = document.createElement('canvas'); toile.width = L * 2 + MARGE * 3; toile.height = H + MARGE * 2; const c = toile.getContext('2d'); c.fillStyle = '#1c120b'; c.fillRect(0, 0, toile.width, toile.height); c.textAlign = 'center';
        c.save(); c.translate(MARGE, MARGE); await avers(c, x, t); c.restore(); c.save(); c.translate(L + MARGE * 2, MARGE); revers(c, x, t); c.restore();
        return new Promise((ok, non) => toile.toBlob(b => b ? ok(b) : non(new Error('image vide')), 'image/png'));
    };
})();
