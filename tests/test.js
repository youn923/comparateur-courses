// Lance l'appli dans un vrai navigateur, avec de faux prix et un faux GitHub.
// npm install && npx playwright install chromium && npm test
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), path = require('path');
const RACINE = path.join(__dirname, '..'), FAUX = path.join(__dirname, 'faux-prix.json');
const TYPES = { html: 'text/html', js: 'text/javascript', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
let bons = 0; const rates = [], erreurs = [];
const verifie = (nom, ok, vu = '') => { ok ? bons++ : rates.push(nom + (vu !== '' ? ' → ' + String(vu).slice(0, 300) : '')) };
const etape = async (nom, f) => { try { await f() } catch (e) { rates.push(nom + ' : ' + e.message.split('\n')[0]) } };
const serveur = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]).replace(/^\/mes-prix/, ''); if (u === '/') u = '/index.html';
  try { const b = fs.readFileSync(path.join(RACINE, path.normalize(u))); r.writeHead(200, { 'content-type': TYPES[u.split('.').pop()] || 'text/plain' }); r.end(b) } catch { r.writeHead(404); r.end() }
});
const gh = { fichier: null, sha: 0, code: 'bon-code' };
(async () => {
  await new Promise(r => serveur.listen(0, r)); const port = serveur.address().port, nav = await chromium.launch();
  async function appareil({ large = 390, plein = true, sw = 'block' } = {}) {
    const c = await nav.newContext({ viewport: { width: large, height: 844 }, locale: 'fr-FR', serviceWorkers: sw, acceptDownloads: true });
    await c.route('https://api.github.com/**', r => {
      const q = r.request(), rep = (s, o) => r.fulfill({ status: s, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, contentType: 'application/json', body: JSON.stringify(o) });
      if (q.method() === 'OPTIONS') return rep(200, {}); if (q.headers().authorization !== 'Bearer ' + gh.code) return rep(401, {});
      if (!q.url().includes('/contents/')) return rep(200, { private: true });
      if (q.method() === 'GET') return gh.fichier ? rep(200, { sha: '' + gh.sha, content: gh.fichier }) : rep(404, {});
      const d = JSON.parse(q.postData()); if (gh.fichier && d.sha !== '' + gh.sha) return rep(409, {}); gh.fichier = d.content; gh.sha++; rep(200, {});
    });
    const p = await c.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => /Content Security/.test(m.text()) && erreurs.push(m.text()));
    await p.goto(`http://localhost:${port}/mes-prix/`); if (plein) { await p.setInputFiles('[data-imp]', FAUX); await p.waitForSelector('#v-rayon .li') }
    p.D = () => p.evaluate(() => JSON.parse(localStorage.getItem('prix-donnees'))?.donnees || {});
    p.t = s => p.locator(s).innerText(); p.w = (n = 80) => p.waitForTimeout(n);
    p.large = async nom => verifie('largeur ' + nom, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    p.prix = async (id, v) => { await p.click('nav [data-v=rayon]'); await p.click(`#v-rayon [data-open="${id}"]`); await p.fill('#fp', v); await p.click('#fs'); await p.w(); await p.click('#close') };
    return p;
  }
  const relier = async p => { await p.click('#gear'); await p.fill('#ydep', 'moi/mes-prix-donnees'); await p.fill('#ytok', 'bon-code'); await p.fill('#ypw', 'motdepasse'); await p.click('#yon'); await p.waitForSelector('#ynow', { timeout: 15000 }) };

  await Promise.all([etape('import', async () => {
    const p = await appareil({ plein: false }); verifie('accueil vide', (await p.t('#v-rayon')).includes('Bienvenue')); if (process.env.VUES) await p.screenshot({ path: process.env.VUES + '/1.png' });
    await p.setInputFiles('[data-imp]', FAUX); await p.waitForSelector('#v-rayon .li'); let d = await p.D(); verifie('import complet', Object.keys(d).length === 4 && d['products/a'].prices.length === 3);
    await p.prix('a', '1,30'); await p.click('#gear'); verifie('compte', (await p.t('#v-reglages')).includes('3 produits, 6 prix, 1 promo'), await p.t('#v-reglages')); await p.large('réglages'); if (process.env.VUES) await p.screenshot({ path: process.env.VUES + '/2.png' });
    await p.setInputFiles('#v-reglages [data-imp]', FAUX); await p.w(); d = await p.D(); verifie("réimporter n'efface ni ne double", d['products/a'].prices.length === 4, JSON.stringify(d['products/a']));
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#bsave')]); const s = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); verifie('sauvegarde', s.appli === 'mes-prix' && s.donnees['products/a'].prices.length === 4 && /^Sauvegarde_prix_/.test(dl.suggestedFilename()));
    await p.setInputFiles('#v-reglages [data-imp]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"appli":"mes-prix","donnees":{"products/z":{"name":"x","prices":[{"s":"N","p":"<b>"}]}}}') }); await p.w(); verifie('mauvais fichier refusé', !(await p.D())['products/z']);
    await p.reload(); await p.waitForSelector('#v-reglages'); verifie('gardé après fermeture', (await p.D())['products/a'].prices.length === 4);
    await p.goto(`http://localhost:${port}/mes-prix/#rayon`); await p.click('nav [data-v=rayon]'); const [x] = await Promise.all([p.waitForEvent('download'), p.click('[data-xl]')]); verifie('excel', /\.xlsx$/.test(x.suggestedFilename()) && fs.statSync(await x.path()).size > 5000);
  }), etape('articles hors base', async () => {
    const p = await appareil(); await p.click('nav [data-v=liste]'); verifie('aide liste vide', (await p.t('#v-liste')).includes("même s'il n'est pas dans ta base"));
    await p.fill('#q', 'Piles <i>AA'); await p.click('[data-libre]'); await p.w(); let L = await p.t('#v-liste'); verifie('article libre ajouté', L.includes('Piles <i>AA') && L.includes('Hors de ta base'), L); verifie('badge', await p.t('#nb') === '1');
    await p.fill('#q', 'yaourt'); await p.click('#v-liste [data-list=b]'); await p.fill('#q', 'Bougies'); await p.click('[data-libre]'); await p.w();
    await p.fill('#q', 'bougies'); verifie('pas deux fois', (await p.t('#v-liste')).includes('déjà dans ta liste') && await p.locator('[data-libre]').count() === 0); await p.fill('#q', '');
    await p.locator('[data-lq="1"]').first().click(); await p.w(); verifie('quantité', Object.values(await p.D()).some(x => x.on && x.qty === 2)); await p.large('liste'); if (process.env.VUES) await p.screenshot({ path: process.env.VUES + '/3.png' });
    await p.locator('[data-ld]').first().click(); await p.w(); verifie('dans le chariot', /Dans le chariot[\s\S]*Piles/.test(await p.t('#v-liste')) && (await p.t('.cart')).includes('1 sur 3'), await p.t('.cart'));
    await p.click('[data-end]'); await p.w(); let d = await p.D(), k = Object.values(d).find(x => /Piles/.test(x.name)); verifie('rangé mais pas effacé', k && k.on === false && !(await p.t('#v-liste')).includes('Piles'));
    await p.fill('#q', 'pil'); verifie('déjà noté avant', (await p.t('#v-liste')).includes('Déjà notés avant')); await p.fill('#q', '');
    await p.locator('.item', { hasText: 'Bougies' }).locator('[data-lf]').click(); verifie('nom repris', await p.inputValue('#nn') === 'Bougies'); await p.fill('#fp', '2,5'); await p.click('#fs'); await p.w(); await p.click('#close');
    d = await p.D(); const [id] = Object.entries(d).find(([i, x]) => i.startsWith('products/') && x.name === 'Bougies') || []; L = await p.t('#v-liste'); verifie('fiche créée, reste dans la liste une seule fois', id && d['stock/' + id.slice(9)].extra && L.split('Bougies').length === 2 && L.includes('2,50'), L);
    await p.fill('#q', 'Sel'); await p.click('[data-libre]'); await p.w(); await p.locator('[data-lx]').click(); await p.w(); verifie('retiré', !(await p.t('#v-liste')).includes('Hors de ta base')); await p.click('#toast button'); await p.w(); verifie('annuler', (await p.t('#v-liste')).includes('Sel'));
  }), etape('synchro', async () => {
    const [a, b] = await Promise.all([appareil(), appareil({ plein: false })]); await relier(a); verifie('chiffré', gh.fichier && !Buffer.from(gh.fichier, 'base64').toString().includes('Pâtes')); await relier(b); verifie('deuxième appareil', Object.keys(await b.D()).length === 4);
    // les deux ajoutent un prix sur le même produit avant de se synchroniser
    await a.context().setOffline(true); await a.prix('a', '1,31'); await b.prix('a', '1,32'); await b.w(1500); await a.context().setOffline(false); await a.evaluate(() => synchro.lancer()); await b.evaluate(() => synchro.lancer()); await a.evaluate(() => synchro.lancer());
    const x = (await a.D())['products/a'].prices.map(e => e.p).sort().join(), y = (await b.D())['products/a'].prices.map(e => e.p).sort().join(); verifie('aucun prix perdu', x === y && x === '1,1.2,1.31,1.32,1.5', x + ' / ' + y);
    // un prix annulé ne revient pas
    await a.click('nav [data-v=rayon]'); await a.click('#v-rayon [data-open=b]'); await a.fill('#fp', '7'); await a.click('#fs'); await a.w(1500); await a.evaluate(() => synchro.lancer()); await b.evaluate(() => synchro.lancer()); await a.click('#toast button'); await a.w(100); await a.evaluate(() => synchro.lancer()); await b.evaluate(() => synchro.lancer());
    verifie('annulation partout', !(await a.D())['products/b'].prices.some(e => e.p === 7) && !(await b.D())['products/b'].prices.some(e => e.p === 7));
    const s = gh.sha; await a.evaluate(() => synchro.lancer()); await b.evaluate(() => synchro.lancer()); verifie('ne tourne pas en boucle', gh.sha === s);
  }), etape('largeurs', async () => {
    for (const l of [360, 1366]) { const p = await appareil({ large: l }); for (const v of ['rayon', 'maison', 'liste', 'promos']) { await p.click(`nav [data-v=${v}]`); await p.large(v + ' ' + l) } for (const v of ['hausses', 'completer']) { await p.click('nav [data-v=rayon]'); await p.click(`[data-go=${v}]`); await p.large(v + ' ' + l) } }
  })]);
  await etape('sans internet', async () => {
    const p = await appareil({ sw: 'allow' }); await p.evaluate(() => navigator.serviceWorker.ready); await p.w(800); serveur.close(); serveur.closeAllConnections(); await p.reload(); await p.waitForSelector('#v-rayon .li'); verifie('marche sans réseau', (await p.t('#v-rayon')).includes('Pâtes test'));
    const [x] = await Promise.all([p.waitForEvent('download'), p.click('[data-xl]')]); verifie('excel sans réseau', !!x);
  });
  verifie('aucune erreur', !erreurs.length, erreurs.join(' | ')); await nav.close();
  console.log(`${bons} vérifications réussies` + (rates.length ? `, ${rates.length} ratées :\n- ` + rates.join('\n- ') : '')); process.exit(rates.length ? 1 : 0);
})();
