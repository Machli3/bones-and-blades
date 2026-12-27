// Peint les petits dessins du menu, des règles et de « Mon contenu », et les range sur des planches dans dessins/.
// node peindre.mjs [--essai nom…]      BB_PUPPETEER donne le dossier de puppeteer-core, BB_SORTIE celui des essais.
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const ici = path.dirname(fileURLToPath(import.meta.url)), lire = (f) => fs.readFileSync(path.join(ici, f), 'utf8'), essai = process.argv.includes('--essai'), noms = process.argv.slice(2).filter(a => a[0] !== '-');
const pup = (await import(process.env.BB_PUPPETEER ? pathToFileURL(process.env.BB_PUPPETEER).href : 'puppeteer-core')).default;
const PLANCHES = essai ? { essai: (await import(process.env.BB_ESSAI ? pathToFileURL(process.env.BB_ESSAI).href : './scenes.mjs')).default } : (await import('./scenes.mjs')).PLANCHES;
const nav = await pup.launch({ executablePath: process.env.BB_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] }), page = await nav.newPage(); page.on('console', m => console.log(m.text())); page.on('pageerror', e => console.log('FAUTE', e.message));
await page.addScriptTag({ content: lire('moteur.js') });
await page.evaluate((p) => { window.peindre = window.Moteur(p, 512); }, lire('../trophees/peinture.glsl'));
const sortie = essai ? process.env.BB_SORTIE : path.join(ici, '../../dessins'); fs.mkdirSync(sortie, { recursive: true });
for (const [nom, scenes] of Object.entries(PLANCHES)) {
    const les = Object.entries(scenes).filter(([n]) => !noms.length || noms.includes(n)), t = Date.now(), C = 128, L = Math.min(12, les.length);
    const img = await page.evaluate((les, C, L) => { const f = document.createElement('canvas'); f.width = L * C; f.height = Math.ceil(les.length / L) * C; const x = f.getContext('2d'); x.imageSmoothingQuality = 'high'; les.forEach(([n, s], i) => { try { x.drawImage(window.peindre(s), i % L * C, (i / L | 0) * C, C, C); } catch (e) { console.log('FAUTE', n, e.message); } }); return f.toDataURL('image/webp', .9); }, les, C, L);
    const b = Buffer.from(img.split(',')[1], 'base64'); fs.writeFileSync(path.join(sortie, nom + '.webp'), b); console.log(nom, les.length + ' dessins', Math.round(b.length / 1024) + ' Ko', ((Date.now() - t) / 1000).toFixed(1) + ' s');
}
if (!essai) fs.writeFileSync(path.join(sortie, 'noms.js'), '// Écrit par tools/dessins/peindre.mjs : quel dessin est à quelle place sur sa planche (12 par rangée).\nwindow.DESSINS_PEINTS = ' + JSON.stringify(Object.fromEntries(Object.entries(PLANCHES).map(([k, v]) => [k, Object.keys(v)])), null, 1).replace(/\n  /g, ' ') + ';\n');
await nav.close();
