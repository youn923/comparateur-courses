// L'appli s'ouvre toujours depuis le téléphone, avec des fichiers de la même version.
// Une nouvelle version se télécharge en entier quand il y a du réseau, puis sert à l'ouverture suivante.
// À CHAQUE publication : augmenter le numéro de C, sinon les téléphones gardent l'ancienne version.
const C='prix-v5',F=['./','index.html','app.js','stockage.js','xlsx.full.min.js','inter.woff2','manifest.webmanifest','icone-180.png','icone-192.png','icone-512.png'];
addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('prix-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
 e.respondWith(caches.open(C).then(async c=>await c.match(r,{ignoreSearch:true})||(r.mode==='navigate'?await c.match('./'):null)||fetch(r)))});
