// Lance l'appli dans un vrai navigateur, avec de faux prix.
// npm install && npx playwright install chromium && npm test
// MOTEUR=webkit npm test : le même contrôle avec le moteur le plus proche de Safari
const moteur = require('playwright')[process.env.MOTEUR || 'chromium'], fs = require('fs'), http = require('http'), path = require('path');
const RACINE = path.join(__dirname, '..'), FAUX = path.join(__dirname, 'faux-prix.json');
const TYPES = { html: 'text/html', js: 'text/javascript', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
let bons = 0, neuf = false; const rates = [], erreurs = [];
const verifie = (nom, ok, vu = '') => { ok ? bons++ : rates.push(nom + (vu !== '' ? ' → ' + String(vu).slice(0, 300) : '')) };
const etape = async (nom, f) => { try { await f() } catch (e) { rates.push(nom + ' : ' + e.message.split('\n')[0]) } };
const serveur = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]).replace(/^\/mes-prix/, ''); if (u === '/') u = '/index.html';
  try { let b = fs.readFileSync(path.join(RACINE, path.normalize(u))); if (neuf && /index.html|app.js|sw.js/.test(u)) b = b.toString().replace('<title>Mes prix', '<title>v2').replace("'use strict';", "'use strict';window.v2=1;").replace(/prix-v\d+/, 'prix-v999'); r.writeHead(200, { 'content-type': TYPES[u.split('.').pop()] || 'text/plain' }); r.end(b) } catch { r.writeHead(404); r.end() }
});
(async () => {
  await new Promise(r => serveur.listen(0, r)); const port = serveur.address().port, nav = await moteur.launch();
  async function appareil({ large = 390, plein = true, sw = 'block', heure, donnees } = {}) {
    const c = await nav.newContext({ viewport: { width: large, height: 844 }, locale: 'fr-FR', timezoneId: 'Europe/Paris', serviceWorkers: sw, acceptDownloads: true });
    const p = await c.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => /Content Security/.test(m.text()) && erreurs.push(m.text()));
    if (heure) await p.clock.install({ time: new Date(heure) });
    await p.goto(`http://localhost:${port}/mes-prix/`); if (plein) { await p.setInputFiles('[data-imp]', donnees ? { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ appli: 'mes-prix', temps: {}, donnees })) } : FAUX); await p.waitForSelector('#v-rayon .li') }
    p.D = () => p.evaluate(() => JSON.parse(localStorage.getItem('prix-donnees'))?.donnees || {});
    p.t = s => p.locator(s).innerText(); p.w = (n = 80) => p.waitForTimeout(n);
    p.large = async nom => verifie('largeur ' + nom, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    p.prix = async (id, v) => { await p.click('nav [data-v=rayon]'); await p.click(`#v-rayon [data-open="${id}"]`); await p.fill('#fp', v); await p.click('#fs'); await p.w(); await p.click('#close') };
    return p;
  }
  await Promise.all([etape('import', async () => {
    const p = await appareil({ plein: false }); verifie('accueil vide', (await p.t('#v-rayon')).includes('Bienvenue')); if (process.env.VUES) await p.screenshot({ path: process.env.VUES + '/1.png' });
    await p.setInputFiles('[data-imp]', FAUX); await p.waitForSelector('#v-rayon .li'); let d = await p.D(); verifie('import complet', Object.keys(d).length === 4 && d['products/a'].prices.length === 3);
    await p.prix('a', '1,30'); await p.click('#gear'); verifie('compte', (await p.t('#v-reglages')).includes('3 produits, 6 prix, 1 promo'), await p.t('#v-reglages')); await p.large('réglages'); if (process.env.VUES) await p.screenshot({ path: process.env.VUES + '/2.png' });
    await p.setInputFiles('#v-reglages [data-imp]', FAUX); await p.w(); d = await p.D(); verifie("réimporter n'efface ni ne double", d['products/a'].prices.length === 4, JSON.stringify(d['products/a']));
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#v-reglages [data-copie]')]); const s = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); verifie('sauvegarde', s.appli === 'mes-prix' && s.donnees['products/a'].prices.length === 4 && /^Sauvegarde_prix_/.test(dl.suggestedFilename()));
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
  }), etape('saisie', async () => {
    const p = await appareil(); await p.click('#v-rayon [data-open=a]');
    for (const v of ['0', '-2', 'abc', '1,2,3', '12abc']) { await p.fill('#fp', v); await p.click('#fs'); await p.w(40) } verifie('prix mal tapés refusés', (await p.D())['products/a'].prices.length === 3);
    await p.fill('#fp', '124'); verifie('prix inhabituel signalé', (await p.t('#say')).includes('inhabituel') && (await p.t('#fs')).startsWith('Oui, enregistrer 124,00'), await p.t('#say'));
    await p.fill('#fp', '1,25'); verifie('prix normal sans alerte', await p.t('#fs') === 'Enregistrer ce prix');
    await p.reload(); await p.w(200); verifie('brouillon gardé', await p.inputValue('#fp') === '1,25'); await p.click('#fs'); await p.w(); await p.click('#close'); await p.reload(); await p.w(200); verifie('brouillon oublié une fois enregistré', !await p.locator('#sheet').isVisible() && (await p.D())['products/a'].prices.length === 4);
    await p.click('#v-rayon [data-open=a]'); await p.fill('#fp', '1,25'); await p.selectOption('#fo', 'drive'); await p.click('#fs'); await p.w(); const x = (await p.D())['products/a'].prices; verifie('même prix au Drive gardé à part', x.length === 5 && x[3].o === 'rayon' && x[4].o === 'drive', JSON.stringify(x)); await p.click('#close');
    const q = async t => { await p.fill('#q', t); return p.locator('#v-rayon .li').count() }; for (const [t, n] of [['pates 500g', 1], ['yaourts', 2], ['yaort', 2], ['yaourtt', 2], ['chocolat', 0], ['test pates', 1]]) verifie('recherche ' + t, await q(t) === n, await q(t));
  }), etape('promos', async () => {
    const p = await appareil(); await p.click('nav [data-v=promos]'); const n = async () => Object.keys(await p.D()).filter(k => k.startsWith('promos/')).length;
    const add = async (a, b) => { await p.click('[data-addp]'); await p.fill('#pf-n', 'Yaourt test'); await p.fill('#pf-a', a); await p.fill('#pf-b', b); await p.click('#pf .prim'); await p.w(); const o = await p.locator('#pd').isVisible(), m = o ? await p.t('#pf-o') : ''; if (o) await p.click('[data-closep]'); return m };
    await add('0,90', '0,60'); verifie('promo ajoutée', await n() === 2); verifie('promo en double refusée', (await add('0,90', '0,60')).includes('déjà') && await n() === 2); verifie('promo plus chère refusée', (await add('0,90', '1,20')).includes('moins chère') && await n() === 2);
  }), etape('double dans la liste', async () => {
    const p = await appareil(); await p.click('#v-rayon [data-open=b]'); await p.click('[data-lk=c]'); await p.w(); await p.click('#close'); await p.click('nav [data-v=liste]'); await p.fill('#q', 'yaourt'); for (const i of ['b', 'c']) await p.click(`#v-liste [data-list=${i}]`); await p.fill('#q', ''); await p.w();
    verifie('double signalé', (await p.t('#v-liste')).includes('comptés deux fois')); await p.click('#v-liste [data-list=c]'); await p.w(); verifie('un seul gardé', !(await p.t('#v-liste')).includes('comptés deux fois') && await p.locator('.item').count() === 1);
  }), etape('protection', async () => {
    const p = await appareil(); verifie('import = une copie existe, pas de rappel', !(await p.t('#v-rayon')).includes('Protège'));
    await p.evaluate(() => localStorage.setItem('prix-copie', '2020-01-01')); await p.reload(); await p.w(200); verifie('rappel expliqué', (await p.t('#v-rayon')).includes('Ta dernière copie date du 01/01/2020')); if (process.env.VUES) await p.screenshot({ path: process.env.VUES + '/4.png' });
    await p.click('[data-tard]'); await p.w(); verifie('rappel reporté', !(await p.t('#v-rayon')).includes('Protège')); await p.evaluate(() => localStorage.removeItem('prix-rappel')); await p.reload(); await p.w(200); const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-copie]')]); await p.w(); verifie('copie depuis le rappel', !!d && !(await p.t('#v-rayon')).includes('Protège'));
    await p.evaluate(() => { localStorage.removeItem('prix-copie'); window.f_ = fichiers.save; fichiers.save = async () => { throw new DOMException('x', 'AbortError') } }); await p.click('nav [data-v=maison]'); await p.click('nav [data-v=rayon]'); await p.click('[data-copie]'); await p.w(); verifie('copie annulée : pas comptée', !await p.evaluate(() => localStorage.getItem('prix-copie')) && (await p.t('#toast')).includes('pas été créée')); await p.evaluate(() => { fichiers.save = f_; localStorage.setItem('prix-copie', '2099-01-01') });
    await p.evaluate(() => localStorage.setItem('prix-donnees', '{abîmé')); await p.reload(); await p.w(200); verifie('données abîmées expliquées', (await p.t('#abime')).includes('Rien n\'a été effacé') && await p.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('prix-abime-') && localStorage[k] === '{abîmé'))); if (process.env.VUES) await p.screenshot({ path: process.env.VUES + '/5.png' });
    await p.reload(); await p.w(200); verifie('toujours proposé à la réouverture', await p.locator('#abime').isVisible()); await p.click('#ab-s'); await p.w(); verifie('copie automatique reprise', (await p.D())['products/a'].prices.length === 3 && !await p.locator('#abime').isVisible());
    await p.click('#v-rayon [data-open=a]'); await p.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('x', 'QuotaExceededError') } }); await p.fill('#fp', '1,27'); await p.click('#fs'); await p.w(); verifie('mémoire pleine : rien d\'affiché à tort', !(await p.t('#i1')).includes('1,27') && await p.inputValue('#fp') === '1,27' && (await p.t('#toast')).includes('mémoire'), await p.t('#i1'));
  }), etape('fichier piégé', async () => {
    const p = await appareil({ plein: false }), x = '<img src=x onerror="window.xss=1">', imp = o => p.setInputFiles('#v-rayon [data-imp]', { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ appli: 'mes-prix', temps: {}, donnees: o })) });
    await imp({ 'products/a': { name: 'a', habit: x, prices: [] } }); await p.w(); verifie('type inattendu refusé', !Object.keys(await p.D()).length);
    await imp({ 'products/a': { name: x, cat: x, note: x, old: [x], habit: 1, lien: 'b', prices: [{ s: 'N', p: 1, d: '2030-01-01' }] }, 'products/b': { name: x + 'b', lien: 'a', prices: [{ s: 'C', p: 1 }] }, 'promos/o': { pid: 'a', name: x, note: x, s: 'N', k: 'prix', a: 2, b: 1, d: null }, 'libre/l': { name: x, qty: 1, on: true }, 'stock/a': { left: 'rien' } }); await p.waitForSelector('#v-rayon .li');
    for (const v of ['maison', 'liste', 'promos', 'rayon']) { await p.click(`nav [data-v=${v}]`); await p.w(30) } await p.locator('#v-rayon [data-open]').first().click(); await p.w(150); verifie('aucun code exécuté', !await p.evaluate(() => window.xss)); verifie('aucune balise créée', await p.locator('main img, dialog img').count() === 0);
  }), etape('prix et format illisibles', async () => {
    const p = await appareil(), lisible = () => p.evaluate(() => { try { stockage.lire(stockage.exporter()); return true } catch (e) { return false } }), n = async () => (await p.D())['products/b'].prices; await p.click('#v-rayon [data-open=b]');
    for (const v of ['0,004', '2€5', '1 24']) { await p.fill('#fp', v); await p.click('#fs'); await p.w() } verifie('moins d\'un centime ou mal tapé : refusé', (await n()).length === 1, JSON.stringify(await n()));
    for (const v of ['6x125', 'abc', '0,0001']) { await p.fill('#fp', '1,10'); if (!await p.locator('#fq').isVisible()) await p.locator('#f summary').click(); await p.fill('#fq', v); await p.click('#fs'); await p.w() } verifie('format illisible : prévenu, rien de perdu', (await n()).length === 1 && await p.inputValue('#fp') === '1,10' && (await p.t('#say')).includes('Format'), JSON.stringify(await n()));
    await p.fill('#fq', '1,234567'); await p.selectOption('#fu', 'kg'); await p.fill('#fp', '1,10 €'); await p.click('#fs'); await p.w(); verifie('format précis accepté', (await n()).at(-1).q === 1.234567 && (await n()).at(-1).p === 1.1, JSON.stringify(await n())); verifie('la copie reste relisible', await lisible());
  }), etape('changer de magasin pendant la saisie', async () => {
    const p = await appareil(); await p.fill('#q', 'Riz neuf'); await p.click('[data-new]'); await p.fill('#fp', '2'); await p.fill('#fq', '750'); await p.selectOption('#fu', 'ml'); await p.click('[data-ss=C]'); verifie('format gardé', await p.inputValue('#fq') === '750' && await p.inputValue('#fu') === 'ml', await p.inputValue('#fq'));
    await p.reload(); await p.w(200); verifie('brouillon : bon magasin', await p.inputValue('#fp') === '2' && await p.getAttribute('[data-ss=C]', 'aria-pressed') === 'true'); await p.click('#close');
    await p.fill('#q', ''); await p.click('#v-rayon [data-open=a]'); await p.click('#ed summary'); await p.fill('#et', 'ma note'); await p.click('[data-ss=C]'); verifie('note en cours gardée', await p.inputValue('#et') === 'ma note'); verifie('format connu repris', await p.inputValue('#fq') === '500');
  }), etape('apostrophe et virgule', async () => {
    const p = await appareil({ donnees: { 'products/a': { name: "Huile d'olive 1,5 L", habit: 1, prices: [{ s: 'N', p: 9, d: '2026-01-01' }] } } });
    for (const t of ["d'olive", 'd\u2019olive', '1,5', '1.5', '1.5L']) { await p.fill('#q', t); verifie('recherche ' + t, await p.locator('#v-rayon .li').count() === 1) }
    await p.fill('#q', 'Huile d\u2019olive 1.5L'); await p.click('[data-new]'); verifie('même nom = pas de deuxième fiche', await p.locator('#fs').isDisabled());
  }), etape('origine changée', async () => {
    const p = await appareil(); await p.click('#v-rayon [data-open=b]'); for (const o of ['rayon', 'drive']) { await p.fill('#fp', '1,05'); await p.selectOption('#fo', o); await p.click('#fs'); await p.w() }
    await p.locator('#i2 summary', { hasText: 'Historique' }).click(); const ligne = p.locator('.h select[data-o="1"]'); await ligne.selectOption('drive'); await p.w(); const x = (await p.D())['products/b'].prices; verifie('pas de doublon par l\'origine', x.filter(e => e.o === 'drive').length === 1 && x.length === 3 && await ligne.inputValue() === 'rayon', JSON.stringify(x));
    await ligne.selectOption('ticket'); await p.w(); verifie('origine modifiable', (await p.D())['products/b'].prices[1].o === 'ticket');
  }), etape('hausse déjà vue puis revenue', async () => {
    const p = await appareil({ donnees: { 'products/a': { name: 'Lait test', habit: 1, vu: { N: 1.5 }, prices: [{ s: 'N', p: 1, d: '2026-01-01' }, { s: 'N', p: 1.5, d: '2026-02-01' }] } } }), n = () => p.t('[data-go=hausses] b'); verifie('déjà vue', await n() === '0');
    await p.prix('a', '1,20'); verifie('baisse', await n() === '0'); await p.prix('a', '1,50'); verifie('nouvelle hausse comptée', await n() === '1', await n());
  }), etape('annuler garde « vu »', async () => {
    const p = await appareil({ donnees: { 'products/a': { name: 'Lait test', habit: 1, vu: { N: 1.5 }, prices: [{ s: 'N', p: 1, d: '2026-01-01' }, { s: 'N', p: 1.5, d: '2026-02-01' }] } } }); await p.click('#v-rayon [data-open=a]'); await p.fill('#fp', '1,20'); await p.click('#fs'); await p.w(); await p.click('#toast button'); await p.w(); const a = (await p.D())['products/a']; verifie('annulé comme avant', a.prices.length === 2 && a.vu.N === 1.5, JSON.stringify(a));
  }), etape('mémoire pleine, produit neuf', async () => {
    const p = await appareil(); await p.fill('#q', 'Produit neuf'); await p.click('[data-new]'); await p.evaluate(() => { window.s_ = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException('x', 'QuotaExceededError') } }); await p.fill('#fp', '3'); await p.fill('#fq', '200'); await p.click('#fs'); await p.w(150);
    verifie('saisie gardée et expliquée', await p.locator('#nn').count() === 1 && await p.inputValue('#nn') === 'Produit neuf' && await p.inputValue('#fp') === '3' && await p.inputValue('#fq') === '200' && (await p.t('#toast')).includes('mémoire')); await p.evaluate(() => { Storage.prototype.setItem = s_ }); await p.click('#fs'); await p.w(); verifie('enregistré au deuxième essai', Object.values(await p.D()).some(x => x.name === 'Produit neuf' && x.prices.length === 1));
  }), etape('minuit', async () => {
    const p = await appareil({ heure: '2026-12-31T23:58:00+01:00' }); await p.click('#v-rayon [data-open=b]'); verifie('31 décembre', await p.inputValue('#fd') === '2026-12-31'); await p.clock.fastForward(300000); await p.fill('#fp', '1'); verifie('date affichée après minuit', await p.inputValue('#fd') === '2027-01-01', await p.inputValue('#fd')); await p.click('#fs'); await p.clock.runFor(100); verifie('date enregistrée après minuit', (await p.D())['products/b'].prices.at(-1).d === '2027-01-01');
    const q = await appareil({ heure: '2026-09-01T00:30:00+02:00', donnees: { 'products/a': { name: 'Lait test', habit: 1, prices: [{ s: 'N', p: 1, d: '2026-07-02' }] } } }); await q.click('[data-go=hausses]'); verifie('61 jours à minuit et demi', (await q.t('#v-hausses')).includes('À revérifier'));
  }), etape('bouton Terminer entier', async () => {
    const p = await appareil({ large: 320, donnees: { 'products/a': { name: 'Lait test', habit: 1, prices: [{ s: 'N', p: 234.56, d: '2026-01-01' }] }, 'stock/a': { left: 'rien', qty: 50, done: true }, 'libre/x': { name: 'Sel', qty: 1, on: true } } }); await p.click('nav [data-v=liste]'); await p.w(); verifie('bouton Terminer non coupé', await p.evaluate(() => { const b = document.querySelector('[data-end]'); return b.scrollWidth <= b.clientWidth + 1 }));
  }), etape('largeurs', async () => {
    for (const l of [320, 360, 1366]) { const p = await appareil({ large: l }); for (const v of ['rayon', 'maison', 'liste', 'promos']) { await p.click(`nav [data-v=${v}]`); await p.large(v + ' ' + l) } for (const v of ['hausses', 'completer']) { await p.click('nav [data-v=rayon]'); await p.click(`[data-go=${v}]`); await p.large(v + ' ' + l) } }
  })]);
  await etape('sans internet', async () => {
    const p = await appareil({ sw: 'allow' }); await p.evaluate(() => navigator.serviceWorker.ready); await p.w(800);
    neuf = true; await p.reload(); await p.w(1200); await p.reload(); await p.w(300); verifie('mise à jour complète, prix gardés', await p.title() === 'v2' && await p.evaluate(() => !!window.v2) && (await p.t('#v-rayon')).includes('Pâtes test'));
    serveur.close(); serveur.closeAllConnections(); await p.reload(); await p.waitForSelector('#v-rayon .li'); verifie('marche sans réseau', (await p.t('#v-rayon')).includes('Pâtes test'));
    const [x] = await Promise.all([p.waitForEvent('download'), p.click('[data-xl]')]); verifie('excel sans réseau', !!x);
  });
  verifie('aucune erreur', !erreurs.length, erreurs.join(' | ')); await nav.close();
  console.log(`${bons} vérifications réussies` + (rates.length ? `, ${rates.length} ratées :\n- ` + rates.join('\n- ') : '')); process.exit(rates.length ? 1 : 0);
})();
