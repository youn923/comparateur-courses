'use strict';
{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ST={N:'Netto',C:'Carrefour'},ot=s=>s==='N'?'C':'N';
const UN={g:['kg',.001],kg:['kg',1],ml:['L',.001],L:['L',1],pièce:['pièce',1],m:['m',1]};
const eur=x=>x.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+'\u00a0€';
// prix d'étiquette : euros en grand, centimes en petit
const px=(x,c='')=>`<b class="px ${c}${x<1000?'':' gd'}">${eur(x).replace(/,.*/,'<i>$&</i>')}</b>`;
const num=(t,n=4)=>{const c=String(t).trim().replace(/\s*€$/,'').replace(/^(\d)\s(?=\d{3}(?!\d))/,'$1').replace(',','.');if(!RegExp(`^(\\d{1,${n}}(\\.\\d{0,${n}})?|\\.\\d{1,${n}})$`).test(c))return null;const x=parseFloat(c);return x>0?x:null};
const today=(n=0)=>{const d=new Date;d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const day=d=>d?String(d).split('-').reverse().join('/'):'date inconnue';
const nice=s=>String(s).replace(/ \(Carrefour\)| Netto(?=[ ,]|$)| Carrefour(?= )/g,'').replace(' — ',', ').replace(/(\d) (?=(kg|g|ml|cl|L|l|m)(?![a-zà-ÿ]))/g,'$1\u00a0');
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/œ/g,'oe').replace(/[\u2018\u2019]/g,"'");
const CATS=['Frais','Surgelé','Salé','Sucré et boissons','Sauces et condiments','Maison et hygiène'];
// « 125g » = « 125 g », « 1.5 » = « 1,5 »
const cl=s=>norm(s).replace(/(\d)\.(?=\d)/g,'$1,').replace(/(\d)\s*(kg|g|ml|cl|l|m|x)(?![a-z])/g,'$1 $2').replace(/\s+/g,' ').trim();
const sing=w=>w.length>3?w.replace(/[sx]$/,''):w;
// une seule faute de frappe : lettre en trop, oubliée, changée ou inversée
const proche=(a,b)=>{if(a===b)return true;if(Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;return a.slice(i+1)===b.slice(i)||a.slice(i)===b.slice(i+1)||a.slice(i+1)===b.slice(i+1)||a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2)};
let db=null,P=new Map,S=new Map,R=new Map,L=new Map,ready=0,tab='rayon',store='N',ss='N',cat='',open=null,q='',more=false,dl=null;
// l'appli s'ouvre sur Netto ; Carrefour ne reste choisi que pendant les courses, 3 heures après le dernier geste
const enCours=()=>{try{return localStorage.getItem('store')==='C'&&Date.now()-Number(localStorage.getItem('store-t'))<108e5}catch{return false}};
const choisir=s=>{store=s;try{localStorage.setItem('store',s);if(s==='C')localStorage.setItem('store-t',Date.now())}catch{}};
if(enCours())store='C';

// --- prix ---
const list=p=>Array.isArray(p.prices)?p.prices:[];
const OR={rayon:'Rayon',ticket:'Ticket',drive:'Drive'};
// prix d'un magasin, du plus ancien au plus récent (sans date = plus ancien) ; le Drive reste toujours à part
const byDate=a=>a.map((e,i)=>[e,i]).sort((x,y)=>(x[0].d||'').localeCompare(y[0].d||'')||x[1]-y[1]).map(x=>x[0]);
const seq=(p,s,drive=false)=>byDate(list(p).filter(e=>e.s===s&&(e.o==='drive')===drive));
const last=a=>a.filter(e=>!e.v).at(-1)||a.at(-1)||null;
const cur=(p,s)=>last(seq(p,s)),drv=(p,s)=>last(seq(p,s,true));
const ok=e=>e&&!e.v?e:null;
const per=e=>e&&e.q&&e.u?e.p/e.q:null;
const perT=e=>per(e)?eur(per(e))+(e.u==='pièce'?' la pièce':' / '+e.u):'';
// compare deux prix : null = impossible, sinon {d: écart (b-a), unit}
const diff=(a,b)=>{if(!a||!b||!a.q||!b.q||a.u!==b.u)return null;const same=Math.abs(a.q-b.q)<1e-6;
 return same?{d:b.p-a.p,t:''}:{d:per(b)-per(a),t:a.u==='pièce'?' par pièce':' par '+a.u}};
// équivalent relié à la main : il sert de prix dans le magasin où le produit n'en a pas
const mate=p=>{const q=p.lien&&P.get(p.lien);return q&&q.lien===p.id?q:null};
const ref=(p,s)=>{const e=cur(p,s),q=mate(p),f=q&&ok(cur(q,s));return !ok(e)&&f?{e:f,p:q,m:true}:e?{e,p,m:false}:null};
const re=(p,s)=>ref(p,s)?.e||null;
const win=p=>{const r=diff(ok(re(p,'N')),ok(re(p,'C')));return !r||Math.abs(r.d)<.005?null:{s:r.d>0?'N':'C',d:Math.abs(r.d),t:r.t}};
const rise=(p,s)=>{const a=seq(p,s).filter(e=>!e.v),l=a.at(-1);if(!l)return null;
 const o=a.filter(e=>Math.abs(e.p-l.p)>.004&&(e.q||0)===(l.q||0)).at(-1);return o&&l.p>o.p?{s,o,l,d:l.p-o.p,c:(l.p/o.p-1)*100}:null};
const pct=x=>x.toLocaleString('fr-FR',{maximumFractionDigits:1})+'\u00a0%';

// --- doublons ---
const eq=(x,e)=>x.s===e.s&&x.p===e.p&&(x.d||'')===(e.d||'')&&(x.o||'')===(e.o||'')&&(x.q||0)===(e.q||0)&&!!x.v===!!e.v;
const at=(l,e,i)=>l[i]&&eq(l[i],e)?i:l.findIndex(x=>eq(x,e));
// ajoute un prix ; même magasin, même jour, même prix = pas de deuxième ligne, on complète seulement ce qui manque
function put(l,e){const i=l.findIndex(x=>x.s===e.s&&x.p===e.p&&(x.d||'')===(e.d||'')&&(x.o==='drive')===(e.o==='drive')&&(!x.q||!e.q||Math.abs(x.q-e.q)<1e-6&&x.u===e.u));
 if(i<0)return{l:[...l,e],r:'new'};
 const x=l[i],y={...x};if(!x.o&&e.o)y.o=e.o;if(!x.q&&e.q){y.q=e.q;y.u=e.u}
 return JSON.stringify(x)===JSON.stringify(y)?{l,r:'dup'}:{l:l.map((z,j)=>j===i?y:z),r:'fill'}}
const VIDE=new Set('de du des la le les au aux en et a l d x g kg ml cl m netto carrefour'.split(' '));
const mots=s=>new Set(norm(s).split(/[^a-z]+/).filter(w=>w&&!VIDE.has(w)).map(w=>w.length>3?w.replace(/[sx]$/,''):w));
const twin=(n,not)=>all().find(p=>p.id!==not&&cl(p.name)===cl(n));
const alike=(n,pool=all())=>{const a=mots(n);if(!a.size)return[];return pool.map(p=>{const b=mots(p.name),c=[...a].filter(w=>b.has(w)||w.length>5&&[...b].some(y=>proche(w,y))).length;return{p,k:c/Math.min(a.size,b.size||1),j:c/(a.size+b.size-c)}}).filter(x=>x.k>=.66).sort((x,y)=>y.j-x.j).slice(0,4).map(x=>x.p)};

const lacks=p=>['N','C'].find(s=>!ref(p,s));
const cands=p=>{const m=lacks(p);if(!m||mate(p)||!list(p).length)return[];const pool=all().filter(x=>x.id!==p.id&&!x.off&&!mate(x)&&cur(x,m)&&!cur(x,ot(m)));
 return [...new Set([...pool.filter(x=>p.fam&&x.fam===p.fam),...alike(p.name,pool)])].slice(0,4)};
function link(a,b){const w=new Map,set=(i,v)=>{if(!P.has(i))return;if(!w.has(i))w.set(i,P.get(i).lien||null);P.set(i,{...P.get(i),lien:v});editProduct(i,()=>({lien:v}))};
 for(const i of[a,b]){const o=i&&P.get(i)?.lien;if(o&&o!==a&&o!==b&&P.get(o)?.lien===i)set(o,null)}
 if(b){set(a,b);set(b,a)}else{const o=P.get(a).lien;set(a,null);if(o&&P.get(o)?.lien===a)set(o,null)}
 draw();toast(b?'Équivalents reliés.':'Lien retiré.',()=>{w.forEach((v,i)=>set(i,v));draw()})}

// --- enregistrement ---
const chain={};
function save(path,fn){chain[path]=(chain[path]||Promise.resolve()).then(fn).then(()=>true).catch(()=>{stockage.relire();toast('Pas enregistré : la mémoire de l\'appli est pleine ou bloquée. Fais une copie dans Réglages.');return false});return chain[path]}
function setStock(id,v){const old=S.get(id);S.set(id,v);draw();save('stock/'+id,()=>db.doc('stock/'+id).set(v));return()=>{setStock(id,old||{left:'',qty:1,done:false,extra:false})}}
function editProduct(id,fn){return save('products/'+id,async()=>{const s=await db.doc('products/'+id).get();if(!s.exists)throw 0;
 const c=fn(JSON.parse(JSON.stringify(s.data())));await db.doc('products/'+id).update(c)})}
const T=$('toast');let tt;const ferme=()=>{if(T.isConnected&&T.matches(':popover-open'))T.hidePopover();document.body.classList.remove('msg')};
// se place au-dessus du chariot, et se ferme d'un toucher
function toast(m,undo){ferme();const dlg=['sheet','pd','fin'].map($).find(x=>x.open)||null;(dlg||document.body).append(T);T.textContent=m;if(undo){const b=document.createElement('button');b.textContent='Annuler';b.onclick=()=>{ferme();undo()};T.append(b)}
 T.style.bottom='';document.body.classList.add('msg');
 T.showPopover();const c=!dlg&&document.querySelector('main section:not([hidden]) .cart')?.getBoundingClientRect();if(c&&c.bottom>T.getBoundingClientRect().top-4)T.style.bottom=Math.max(0,innerHeight-c.top+8)+'px';clearTimeout(tt);tt=setTimeout(ferme,undo?6000:4000)}
T.addEventListener('click',ferme);

// --- écrans ---
const all=()=>[...P].map(([id,p])=>({id,...p})).sort((a,b)=>String(a.name).localeCompare(b.name,'fr'));
const st=id=>S.get(id)||{left:'',qty:0,done:false,extra:false};
const inList=id=>{const s=st(id);return s.left==='rien'||s.left==='peu'||s.extra===true};
const qty=p=>Number(st(p.id).qty)||Number(p.habit)||1;
// « Comparer » : les deux prix côte à côte, le moins cher sur fond plein. Dessous, seulement ce qu'il faut savoir.
const vs=p=>{const w=win(p),N=re(p,'N'),C=re(p,'C'),d=diff(ok(N),ok(C)),u=rise(p,store),o=[];
 if(w)o.push(`<small class="ok">${eur(w.d)}${w.t} de moins à ${ST[w.s]}</small>`);else if(d)o.push('<small>Même prix</small>');else if(ok(N)&&ok(C))o.push('<small>Format manquant, pas comparable</small>');
 for(const s of['N','C']){const f=ref(p,s),v=drv(p,s);if(f?.m)o.push(`<small>Équivalent à ${ST[s]} : ${esc(nice(f.p.name))}</small>`);if(f?.e.v)o.push(`<small class="warn">À vérifier à ${ST[s]}</small>`);if(!f&&v)o.push(`<small>Au Drive ${ST[s]} : ${eur(v.p)}</small>`)}
 if(u)o.push(`<small class="warn">${w&&w.s!==store?'↑ Hausse à '+ST[store]:'↑ Hausse'}, avant ${eur(u.o.p)}</small>`);if(p.off)o.push('<small>Tu n\'en achètes plus</small>');return o.join('')};
const cote=(p,s,w)=>{const e=re(p,s);return `<span class="pr ${w?.s===s?'win':''}" data-mag="${s}"><span class="vh">${ST[s]} : </span>${e?px(e.p)+(w?.t?`<small>${perT(e)}</small>`:''):'<small>Pas de prix</small>'}</span>`};
const row=p=>{const w=win(p);return `<button class="li cp" data-open="${esc(p.id)}"><span>${esc(nice(p.name))}</span>${cote(p,'N',w)}${cote(p,'C',w)}<span class="nt">${vs(p)}</span></button>`};
const deux=(h,b)=>`<div class="card"><div class="cp cols"><h2>${h}</h2>${['N','C'].map(s=>`<span class="pt ${s===store?'ici':''}" data-mag="${s}" aria-hidden="true">${ST[s]}</span>`).join('')}</div><div>${b}</div></div>`;
const box=(h,b)=>`<div class="card">${h?`<h2>${h}</h2>`:''}<div>${b}</div></div>`;
const found=()=>{const w=cl(q).split(' ').filter(Boolean).map(sing),a=all().map(p=>({p,t:cl([p.name,...(p.old||[])].join(' '))})),e=a.filter(x=>w.every(k=>x.t.includes(k)));
 if(e.length)return e.map(x=>x.p);
 return a.filter(x=>{const m=x.t.split(/[^a-z0-9]+/).map(sing);return w.every(k=>x.t.includes(k)||k.length>4&&m.some(y=>proche(k,y)))}).map(x=>x.p)};

const moreBtn=n=>n?`<button class="soft wide" data-more>${more?'Masquer les autres produits':n>1?'Voir les '+n+' autres produits':'Voir l\'autre produit'}</button>`:'';
const inCat=p=>(p.cat||'Non classé')===cat;
const rises=()=>all().filter(p=>!p.off).flatMap(p=>['N','C'].map(s=>{const u=rise(p,s);return u&&{...u,p,seen:p.vu?.[s]===u.l.p}}).filter(Boolean)).sort((a,b)=>b.s.localeCompare(a.s)||(b.l.d||'').localeCompare(a.l.d||'')||b.c-a.c);
// seuls les manques de Netto comptent ; ceux de Carrefour restent visibles à part, sans être réclamés
const noFmt=p=>{const e=cur(p,'N');return e&&!e.q?'N':null},unsure=p=>cur(p,'N')?.v?'N':null;
const autre=p=>{const e=cur(p,'C');return e&&(e.v||!e.q)?'C':list(p).length?lacks(p):null};
const first=a=>[...a].sort((x,y)=>(y.habit?1:0)-(x.habit?1:0));
function hausses(){const a=rises(),n=a.filter(x=>!x.seen),v=a.filter(x=>x.seen),lim=today(-60);
 const li=x=>`<div class="li"><button class="n" data-open="${esc(x.p.id)}" data-st="${x.s}">${esc(nice(x.p.name))}<small>${ST[x.s]}, ${esc(x.l.d?'vu le '+day(x.l.d):'date inconnue')}</small><small class="warn">${eur(x.o.p)} → ${eur(x.l.p)}, +${pct(x.c)}</small></button><button class="soft" data-vu="${x.s}" data-id="${esc(x.p.id)}">${x.seen?'Non vu':'Vu'}</button></div>`;
 const old=first(all().filter(p=>!p.off)).map(p=>({p,s:'N',e:ok(cur(p,'N'))})).filter(x=>x.e&&(!x.e.d||x.e.d<lim)),sh=more?old:old.slice(0,8);
 return box('Prix en hausse',n.map(li).join('')||'<p>Aucune nouvelle hausse.</p>')+(v.length?box('Déjà vues',v.map(li).join('')):'')
 +(old.length?box('À revérifier à Netto : prix de plus de 2 mois ou sans date',sh.map(x=>`<button class="li" data-open="${esc(x.p.id)}" data-st="${x.s}"><span>${esc(nice(x.p.name))}<small>${ST[x.s]}, ${esc(day(x.e.d))}</small></span><b class="num">${eur(x.e.p)}</b></button>`).join('')):'')+(old.length>8?`<button class="soft wide" data-more>${more?'Réduire':'Voir les '+(old.length-8)+' autres'}</button>`:'')}
let miss=null;
function completer(){const a=first(all().filter(p=>!p.off)),M={f:['Format',a.filter(noFmt),noFmt],v:['À vérifier',a.filter(unsure),unsure],m:['Carrefour',a.filter(autre),autre]}; miss??=!M.f[1].length&&M.v[1].length?'v':'f';const [,l,f]=M[miss],sh=more?l:l.slice(0,20);
 return `<div class="chips" role="group" aria-label="Ce qui manque">${Object.keys(M).map(k=>`<button data-miss="${k}" aria-pressed="${k===miss}">${M[k][0]} ${M[k][1].length}</button>`).join('')}</div>`
 +box({f:'Sans poids ni volume, pas de prix au kilo',v:'Prix à confirmer',m:'Carrefour et équivalents, seulement si tu veux'}[miss],sh.map(p=>{const s=f(p),e=cur(p,s),c=miss==='m'?cands(p)[0]:null;return `<button class="li" data-open="${esc(p.id)}" data-st="${s}"><span>${esc(nice(p.name))}${p.habit?'<small>Habituel</small>':''}${c?`<small class="ok">Équivalent possible : ${esc(nice(c.name))}</small>`:''}</span><span class="r num">${e?`<b>${eur(e.p)}</b>`:''}<small>${e?'':'Pas de prix '}${ST[s]}</small></span></button>`}).join('')||'<p>Rien à compléter.</p>')
 +(l.length>20?`<button class="soft wide" data-more>${more?'Réduire':'Voir les '+(l.length-20)+' autres'}</button>`:'')}
const rappel=()=>{const c=stockage.copie();return !alerte()||stockage.reporte()>today()?'':box('Protège tes prix',`<p>${c?`Ta dernière copie date du ${esc(day(c))}.`:'Tu n\'as encore aucune copie.'} Tes prix sont seulement dans ce téléphone : s'il est perdu ou cassé, la copie est le seul moyen de les retrouver.</p><div class="two gap"><button class="prim" data-copie>Faire une copie</button><button class="soft" data-tard>Plus tard</button></div>`)};
const copier=()=>fichiers.save({filename:`Sauvegarde_prix_${today()}.json`,data:new Blob([stockage.exporter()],{type:'application/json'})}).then(()=>{stockage.copie(today());if($('v-reglages').firstChild)regl();draw();toast('Copie créée. Garde-la hors du téléphone : mail, iCloud, Drive…')},()=>toast('La copie n\'a pas été créée.'));
function rayon(){
 if(!P.size&&!q.trim())return stockage.abime?'':box('',`<p class="big">Bienvenue</p><p class="mute gap">Importe ton fichier de prix pour retrouver tous tes produits, ou cherche un produit en haut pour créer le premier.</p><label class="pick pr">Importer mes prix<input type="file" data-imp accept=".json,application/json" aria-label="Importer mes prix"></label><p class="gap"></p>`);
 const r=found();
 if(q.trim())return (r.length?deux('Résultats',r.map(row).join('')):'<p class="mute">Aucun produit à ce nom.</p>')+`<button class="${r.length?'soft':'prim'} wide" data-new>Créer « ${esc(q.trim())} »</button>`;
  const top=(guide?box('Ajouter un prix','<p class="gap">Écris le nom du produit en haut, ou touche-le dans la liste.</p>'):rappel())+box('À regarder',`<div class="two"><button class="soft" data-go="hausses"><b>${rises().filter(x=>!x.seen).length}</b>Hausses</button><button class="soft" data-go="completer"><b>${all().filter(p=>!p.off&&(noFmt(p)||unsure(p))).length}</b>À compléter</button></div>`);
 if(cat)return top+deux(esc(cat),r.filter(inCat).map(row).join('')||'<p class="mute">Aucun produit.</p>');
 const k=p=>rise(p,store)?0:1,hab=r.filter(p=>p.habit&&!p.off).sort((a,b)=>k(a)-k(b)),rest=r.filter(p=>!hab.includes(p));
 return top+deux('Tes habituels',hab.map(row).join(''))+(more?deux('Les autres',rest.map(row).join('')):'')+moreBtn(rest.length)
 +(dl?'<button class="quiet wide" data-xl>Exporter en Excel</button>':'')}

// tes articles, magasin par magasin : « + » met dans la liste, « ✓ » retire. Ce dont tu n'as pas besoin, tu n'y touches pas.
const vendu=(p,s)=>cur(p,s)||drv(p,s),ici=p=>vendu(p,store)||!vendu(p,ot(store));
const choix=(p,s=store)=>{const i=inList(p.id),n=esc(nice(p.name)),e=cur(p,s),v=drv(p,s);return `<div class="tuile ${i?'mis':''}" data-mag="${s}"><button class="n" data-open="${esc(p.id)}" data-st="${s}"><span>${n}</span><span>${e?.v?'<small class="warn">Prix à vérifier</small>':''}${per(e)?`<small>${perT(e)}</small>`:''}${!i&&mate(p)&&inList(p.lien)?'<small class="warn">Son équivalent est déjà dans ta liste</small>':''}</span></button><div class="regl">${e?px(e.p):`<small>${v?'Au Drive : '+eur(v.p):'Pas de prix'}</small>`}<button class="plus" data-list="${esc(p.id)}" aria-label="${i?'Retirer de ma liste':'Ajouter à ma liste'} : ${n}, ${ST[s]}">${i?'✓':'+'}</button></div></div>`};
const rayonnage=(h,l)=>`<div class="card"><h2 class="ray">${h}</h2><div class="tuiles">${l||'<p class="mute gap">Aucun article.</p>'}</div></div>`;
const parMagasin=r=>{const a=r.filter(ici),b=r.filter(p=>!ici(p)),O=ot(store);return (a.length?rayonnage('À '+ST[store],a.map(p=>choix(p)).join('')):`<p class="mute gap">Aucun article à ce nom à ${ST[store]}.</p>`)+(b.length?rayonnage('Seulement à '+ST[O],b.map(p=>choix(p,O)).join('')):'')};
function articles(){
 const r=found().filter(p=>!p.off),m=r.filter(ici),li=a=>a.map(p=>choix(p)).join(''),h=`À ${ST[store]} : appuie sur + pour l'ajouter`;
 if(q.trim())return parMagasin(r);
 if(cat)return rayonnage(esc(cat)+' à '+ST[store],li(m.filter(inCat)));
 if(m.filter(p=>p.habit).length<3)return rayonnage(h,li(m));
 const hab=m.filter(p=>p.habit||!more&&inList(p.id)),rest=m.filter(p=>!hab.includes(p));
 return rayonnage(h,li(hab))+(more?rayonnage('Les autres à '+ST[store],li(rest)):'')+moreBtn(rest.length)}

// --- articles hors base : une fiche « libre » n'est jamais effacée, seulement retirée de la liste ---
const libreNom=n=>[...L].find(([,x])=>cl(x.name)===cl(n));
function setLibre(id,v){const old=L.get(id)||{...v,on:false};L.set(id,v);draw();save('libre/'+id,()=>db.doc('libre/'+id).set(v));return()=>setLibre(id,old)}
function addLibre(n){n=n.trim().slice(0,80);if(!n)return;const f=libreNom(n),id=f?f[0]:'l'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);$('q').value=q='';toast('Ajouté à la liste.',setLibre(id,{name:f?f[1].name:n,qty:1,done:false,on:true}))}
const libreCherche=n=>{if(twin(n))return'';const f=libreNom(n);if(f?.[1].on)return`<p class="mute gap">« ${esc(f[1].name)} » est déjà dans ta liste.</p>`;
 const w=norm(n).split(/\s+/).filter(Boolean),old=[...L].filter(([i,x])=>!x.on&&i!==f?.[0]&&w.every(k=>norm(x.name).includes(k))).slice(0,4);
 return(old.length?box('Déjà notés avant',old.map(([,x])=>`<div class="li"><span>${esc(x.name)}</span><button class="prim" data-libre="${esc(x.name)}">Ajouter</button></div>`).join('')):'')+`<button class="${found().length?'soft':'prim'} wide" data-libre="${esc(n)}">Ajouter « ${esc(n)} » à ma liste</button><p class="mute">Pas besoin de prix ni de fiche.</p>`};
const libreLigne=x=>{const k=esc(x.id);return`<div class="li item ${x.done?'done':''}"><div><label class="ck"><input type="checkbox" id="l-${k}" data-ld="${k}" ${x.done?'checked':''}><span><span class="t">${esc(x.name)}</span></span></label><div class="act"><button class="quiet" data-lf="${k}">Créer sa fiche</button><button class="quiet" data-lx="${k}">Retirer</button></div></div><div class="step"><button data-lq="-1" data-id="${k}" aria-label="Moins">−</button><b>${x.qty}</b><button data-lq="1" data-id="${k}" aria-label="Plus">+</button></div></div>`};
let rep=false; // détail de la comparaison ouvert
let deLibre=null; // article libre dont on est en train de créer la fiche
function liste(){
 if(q.trim()){const f=found();return (f.length?parMagasin(f):'')+libreCherche(q.trim())}
 const r=all().filter(p=>inList(p.id)),li=[...L].map(([id,x])=>({id,...x})).filter(x=>x.on),lt=li.filter(x=>!x.done),ld=li.filter(x=>x.done);
 if(!r.length&&!li.length)return box('',`<p class="big">Ta liste est vide</p><p class="mute gap">Écris un article en haut, même s'il n'est pas dans ta base. Ou choisis dans tes articles avec le bouton +.</p><button class="prim wide" data-go="articles">Voir mes articles</button>`);
 const E=(p,s)=>ok(re(p,s)),sum=(a,s)=>a.reduce((t,p)=>t+(E(p,s)?.p||0)*qty(p),0);
 // comparaison à quantité égale : même format = prix réel, sinon prix au kilo ramené au format du produit de la liste
 const cmp=r.map(p=>{const N=E(p,'N'),C=E(p,'C'),d=diff(N,C),o=ok(cur(p,store))||ok(cur(p,ot(store)))||N,c=e=>(d.t===''?e.p:per(e)*o.q)*qty(p);return{p,N,C,d,cN:d&&c(N),cC:d&&c(C)}});
 const both=cmp.filter(x=>x.d),bn=both.reduce((t,x)=>t+x.cN,0),bc=both.reduce((t,x)=>t+x.cC,0),same=both.every(x=>x.d.t==='');
 const cart=r.filter(p=>st(p.id).done),O=ot(store),ail=p=>!ref(p,store)&&!drv(p,store)&&!!ref(p,O),loin=r.filter(ail),todo=r.filter(p=>!st(p.id).done&&!ail(p)),tl=loin.filter(p=>!st(p.id).done),m=r.filter(p=>!E(p,store)&&!ail(p)).length+li.length;
 const it=p=>{const s=st(p.id),l=ail(p),f=ref(p,l?O:store),e=f?.e,k=esc(p.id),n=qty(p);return `<div class="li item ${s.done?'done':''}"><div><label class="ck"><input type="checkbox" id="c-${k}" data-done="${k}" ${s.done?'checked':''}><span><span class="t">${esc(nice((f||{p}).p.name))}</span>${f?.m?`<small>À la place de : ${esc(nice(p.name))}</small>`:''}<small ${l?`class="ou" data-mag="${O}"`:''}>${l?'À '+ST[O]+' : ':''}${e?(e.v?'À vérifier : ':'')+eur(e.p*n)+(n>1?`, soit ${eur(e.p)} l'unité`:''):'Pas de prix à '+ST[store]}</small></span></label><div class="act"><button class="quiet" data-list="${k}" aria-label="Retirer de ma liste : ${esc(nice(p.name))}">Retirer</button></div></div><div class="step"><button data-q="-1" data-id="${k}" aria-label="Moins">−</button><b>${n}</b><button data-q="1" data-id="${k}" aria-label="Plus">+</button></div></div>`};
 const AIS=['Salé','Sucré et boissons','Sauces et condiments','Maison et hygiène'],rk=c=>c==='Surgelé'?99:c==='Frais'?98:AIS.includes(c)?AIS.indexOf(c):50,cs=[...new Set(todo.map(p=>p.cat||'Non classé'))].sort((a,b)=>rk(a)-rk(b));
 const lo=bn<=bc?'N':'C';
 const pr=[...R.values()].filter(x=>!x.arch).flatMap(x=>r.filter(p=>p.id===x.pid||p.lien&&mate(p)&&p.lien===x.pid).slice(0,1).map(p=>{const n=qty(p),k=x.k==='deux'?n-n%2:x.k==='lot'?n-n%x.n:n;return{x,k,e:(x.a-pu(x))*k}}));
 const dbl=r.filter(p=>mate(p)&&inList(p.lien)&&(p.habit?!mate(p).habit||p.id<p.lien:!mate(p).habit&&p.id<p.lien));
 const ec=Math.abs(bn-bc),tot=r.length+li.length,man=tot-both.length,lim=today(-60),vx=both.filter(x=>[x.N,x.C].some(e=>!e.d||e.d<lim)).length,s_=n=>n>1?'s':'';
 // la réponse d'abord, et jamais plus sûre qu'elle ne l'est : moins de la moitié comparée, ou écart de moins de 0,50 € ou de 2 %, et l'appli ne tranche pas
 const peu=both.length*2<tot,serre=ec<Math.max(.5,Math.max(bn,bc)*.02),net=!peu&&!serre;
 const verdict=!r.length?'':`<div class="card vd"><div><button class="rep" data-rep aria-expanded="${rep}"><span>Netto ou Carrefour ?</span><u>${rep?'Masquer':'Voir'}</u></button>`+(!rep?'':!both.length?'<p class="mute gap">Aucun produit de ta liste n\'est encore comparable : il faut un prix sûr et un format dans les deux magasins.</p>'
 :`<div class="avis ${net?'win':''}" ${net?`data-mag="${lo}"`:''}>${net?`<b class="pt">${ST[lo]} ${man||vx?'semble':'est'} moins cher</b><span>${px(ec)} de moins</span>`:`<b>${peu?'Pas assez de prix pour choisir':ec<.005?'Même prix dans les deux':'Trop serré pour choisir'}</b>${peu||ec<.005?'':`<span>${eur(ec)} d'écart seulement</span>`}`}<small>${both.length} article${s_(both.length)} comparé${s_(both.length)} sur ${tot}</small></div>`
 +(vx?`<p class="warn dt">${vx} avec un prix de plus de 2 mois ou sans date</p>`:'')
 +(net&&lo!==store?`<button class="soft wide ici" data-ici="${lo}">Voir ma liste à ${ST[lo]}</button>`:'')
 +`<div class="lk"><small>Articles comparés, hors promos${same?'':', à quantité égale'} : ${eur(bn)} à Netto, ${eur(bc)} à Carrefour.</small></div>`
 +(man?`<div class="lk"><b>${man} article${s_(man)} pas comparé${s_(man)}</b>${cmp.filter(x=>!x.d).map(x=>`<small>${esc(nice(x.p.name))}, ${x.N&&x.C?'format manquant':x.N?'pas de prix sûr à Carrefour':x.C?'pas de prix sûr à Netto':'pas de prix sûr'}</small>`).join('')}${li.map(x=>`<small>${esc(x.name)}, hors de ta base</small>`).join('')}</div>`:''))+'</div></div>';
 // en haut : ce qui a augmenté dans le magasin choisi, parmi les articles de la liste et pas encore marqué « Vu »
 const up=r.map(p=>{const f=ref(p,store),u=f&&rise(f.p,store);return u&&f.p.vu?.[store]!==u.l.p?{p:f.p,u,e:u.d*qty(p)}:null}).filter(Boolean).sort((a,b)=>b.e-a.e);
 const monte=!up.length?'':`<div class="card up"><h2>En hausse à ${ST[store]}<small class="warn">+${eur(up.reduce((t,x)=>t+x.e,0))} sur ta liste</small></h2><div>${up.slice(0,3).map(({p,u})=>`<button class="li" data-open="${esc(p.id)}" data-st="${store}"><span>${esc(nice(p.name))}</span><span class="num"><s>${eur(u.o.p)}</s> <b>${eur(u.l.p)}</b></span></button>`).join('')}<button class="quiet" data-go="hausses">Voir toutes les hausses</button></div></div>`;
 return dbl.map(p=>`<div class="card"><div><p class="warn gap">« ${esc(nice(p.name))} » et son équivalent « ${esc(nice(mate(p).name))} » sont tous les deux dans ta liste, donc comptés deux fois.</p><button class="soft wide" data-list="${esc(p.lien)}">Retirer « ${esc(nice(mate(p).name))} »</button></div></div>`).join('')+monte+`<div class="papier"><div class="ticket"><div class="tt"><p>Mes courses à ${ST[store]}<small>${day(today())}</small></p><button class="soft" data-go="articles">+ Articles</button></div>`+cs.map(c=>box(esc(c),todo.filter(p=>(p.cat||'Non classé')===c).map(it).join(''))).join('')+(tl.length?box(`Seulement à ${ST[O]}, pas compté à ${ST[store]}`,tl.map(it).join('')):'')+(lt.length?box('Hors de ta base, sans prix',lt.map(libreLigne).join('')):'')+(cart.length||ld.length?box('Dans le chariot',cart.map(it).join('')+ld.map(libreLigne).join('')):'')+'</div></div>'+verdict
 +(pr.length?box('Promos sur ta liste, à part',pr.map(({x,k,e})=>`<div class="li"><span>${esc(nice(P.get(x.pid)?.name||x.name))}<small>${ST[x.s]}, ${esc(pt(x))}, vue le ${esc(day(x.d))}</small></span><span class="r num">${k&&e>0?`<b class="ok">−${eur(e)}</b>`:`<small>${k?'Pas d\'économie':'Quantité insuffisante'}</small>`}</span></div>`).join('')):'')
 +`<div class="cart"><div><small>À payer à ${ST[store]}, environ</small><b class="big num">${eur(sum(r,store))}</b><small>Chariot : ${cart.length+ld.length} sur ${tot}${cart.length?`, ${eur(sum(cart,store))}`:''}${m?`. ${m} sans prix`:''}</small>${loin.length?`<small class="warn">En plus à ${ST[O]} : ${loin.length} article${loin.length>1?'s':''}, ${eur(sum(loin,O))}</small>`:''}</div><button class="prim" data-end ${cart.length+ld.length?'':'disabled'}>Terminer</button></div>`}

const pu=r=>r.k==='deux'?r.a*(2-r.b/100)/2:r.k==='lot'?r.b/r.n:r.b;
const pt=r=>r.k==='deux'?`2e à −${r.b} %, soit pour 2 : ${eur(r.a*(2-r.b/100))}`:r.k==='lot'?`Lot de ${r.n} à ${eur(r.b)}`:'Prix baissé';
function promoList(only,arch=false){const a=[...R].map(([id,r])=>({id,...r})).filter(r=>!!r.arch===arch&&(!only||r.pid===only)).sort((x,y)=>String(y.d||'').localeCompare(x.d||''));
 return a.map(r=>`<div class="li"><span>${only?'':esc(nice(P.get(r.pid)?.name||r.name))}<small>${ST[r.s]||''}, ${esc(pt(r))}</small><small>Vue le ${esc(day(r.d))}${r.note?'. '+esc(r.note):''}</small>${r.arch?`<small>Archivée le ${esc(day(r.arch))}</small>`:''}<button class="quiet" data-arch="${esc(r.id)}">${r.arch?'Remettre en cours':'Archiver'}</button></span><span class="num r">${px(pu(r),'tag promo')}<small><s>${eur(r.a)}</s></small></span></div>`).join('')}

const SUB={hausses:'Hausses',completer:'À compléter',reglages:'Réglages'};
function draw(){
 if(!ready)return;$('load').hidden=true;const mag=['rayon','articles','liste'].includes(tab)?store:'';document.documentElement.dataset.mag=mag;document.documentElement.dataset.tab=tab;$('abime').hidden=!stockage.abime;
 document.querySelectorAll('#ecrans button').forEach(b=>b.dataset.v===(SUB[tab]?'rayon':tab)?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
 $('vite').hidden=tab==='liste';
 document.querySelectorAll('#store button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===store));
 $('h').textContent=SUB[tab]||{rayon:'Comparer',articles:'Articles',liste:'Ma liste',promos:'Promos'}[tab];$('store').hidden=!['rayon','articles','liste'].includes(tab);$('bk').hidden=!SUB[tab];$('gear').hidden=!!SUB[tab];$('gear').querySelector('i').hidden=!alerte();
 const cl=['',...new Set([...CATS,...all().map(p=>p.cat||'Non classé')])].filter(c=>!c||all().some(p=>(p.cat||'Non classé')===c)),ck=cl.join('|');if(!cl.includes(cat))cat='';
 if($('cats').dataset.k!==ck){$('cats').dataset.k=ck;$('cats').innerHTML=cl.map(c=>`<button data-cat="${esc(c)}">${esc(c||'Tous')}</button>`).join('')}
 for(const b of $('cats').children)b.setAttribute('aria-pressed',b.dataset.cat===cat);$('cats').hidden=cl.length<2||!!q.trim()||tab!=='rayon'&&tab!=='articles';
 const nl=all().map(p=>`<option value="${esc(p.name)}">`).join('');if($('names').dataset.k!==nl){$('names').dataset.k=nl;$('names').innerHTML=nl}
 const nb=[...P.keys()].filter(i=>inList(i)&&!st(i).done).length+[...L.values()].filter(x=>x.on&&!x.done).length;$('nb').textContent=nb;$('nb').hidden=!nb;
 $('q').placeholder={rayon:guide?'Nom du produit':'Chercher un produit',articles:'Chercher un produit',liste:'Ajouter un article'}[tab]||'';
 $('qw').hidden=tab==='promos'||!!SUB[tab];
 const foc=document.activeElement?.dataset,key=foc&&JSON.stringify(foc);
 for(const v of['rayon','articles','liste','promos','hausses','completer','reglages'])$('v-'+v).hidden=v!==tab;
 if(tab==='promos'){const l=promoList(),o=promoList(null,true),w=$('promos').querySelector('details')?.open;$('promos').innerHTML=box('Séparées de tes prix normaux',l||'<p>Aucune promo en cours.</p>')+(o?`<details class="card" ${w?'open':''}><summary style="padding:0 16px">Anciennes promos <u>Voir</u></summary><div>${o}</div></details>`:'')}
 else if(tab==='reglages'){if(!$('v-reglages').firstChild)regl()}
 else $('v-'+tab).innerHTML={rayon,articles,liste,hausses,completer}[tab]();
 haut();
 if(key&&key!=='{}')[...document.querySelectorAll('main button,main input')].find(e=>JSON.stringify(e.dataset)===key)?.focus({preventScroll:true});
 if(open&&$('sheet').open)info()}

// --- fiche produit ---
const same=p=>p.fam?all().filter(x=>x.fam===p.fam&&x.id!==open):[];
const catSel=(i,v)=>`<label class="f">Rayon<select id="${i}"><option value="">Non classé</option>${[...new Set([...CATS,...[...P.values()].map(p=>p.cat).filter(Boolean)])].map(c=>`<option ${c===v?'selected':''}>${esc(c)}</option>`).join('')}</select></label>`;
// ce qui est tapé dans une fiche survit à la fermeture de l'appli, 24 h
function brouillon(x){try{x?localStorage.setItem('prix-brouillon',JSON.stringify(x)):localStorage.removeItem('prix-brouillon')}catch(e){}}
function noter(){const g=i=>$(i)?.value??'',p=P.get(open),ch=p&&$('en')&&(g('en')!==p.name||g('ec')!==(p.cat||'')||g('et')!==(p.note||''));if(!g('fp').trim()&&!ch&&!(!open&&g('nn').trim()))return brouillon(null);
 brouillon({t:Date.now(),id:open,ss,v:Object.fromEntries(['fp','fo','fd','fq','fu','nn','nc','en','ec','et'].filter(i=>$(i)&&!(i==='fd'&&$('fd').dataset.auto)).map(i=>[i,$(i).value]))})}
let memo=null; // ticket en cours de saisie : garde son origine et sa date 30 min
function sheet(id,name,d,s){ss=s||store;open=id;const p=id?P.get(id):{name};if(!p)return;const e=id&&(cur(p,ss)||cur(p,ot(ss))||drv(p,ss)||drv(p,ot(ss)));const mm=memo&&Date.now()-memo.t<18e5?memo:null;
 let sz='',su='g';if(e?.q){su=e.u;sz=e.q;if((su==='kg'||su==='L')&&sz<1){su=su==='kg'?'g':'ml';sz=Math.round(sz*1e4)/10}}
 $('sheet').dataset.mag=ss;
 const fm=`<div class="two"><label class="f">Format<input id="fq" inputmode="decimal" value="${esc(String(sz).replace('.',','))}" placeholder="Ex. 500"></label><label class="f">Unité<select id="fu">${Object.keys(UN).map(u=>`<option ${u===su?'selected':''}>${u}</option>`).join('')}</select></label></div>`;
 $('sheet').innerHTML=`<div class="top"><h1 id="ht">${id?esc(nice(p.name)):'Nouveau produit'}</h1><button class="soft" id="close">Fermer</button></div>
 ${id?'<div id="i1"></div>':''}<form id="f" autocomplete="off">${id?'':`<label class="f">Nom<input id="nn" value="${esc(name)}"></label><div id="dup" role="status"></div>${catSel('nc','')}`}
 <div class="seg" role="group" aria-label="Magasin du prix">${['N','C'].map(k=>`<button type="button" style="flex:1" data-ss="${k}" aria-pressed="${k===ss}">${ST[k]}</button>`).join('')}</div>
 <label class="f">Prix normal à ${ST[ss]}, hors promo et fidélité<input class="amt" id="fp" inputmode="decimal" placeholder="0,00"></label>
 <div class="two"><label class="f">Origine<select id="fo">${Object.keys(OR).map(k=>`<option value="${k}" ${k===(mm?'ticket':'rayon')?'selected':''}>${OR[k]}</option>`).join('')}</select></label><label class="f">Date du prix<input id="fd" type="date" max="${today()}" value="${mm?mm.d:today()}" ${mm?'':'data-auto="1"'}></label></div>
 ${sz?`<details><summary>Format : ${esc(String(sz).replace('.',','))} ${su} <u>Changer</u></summary>${fm}</details>`:fm}
 <p id="say" role="status" hidden></p><button class="prim wide" id="fs">Enregistrer ce prix</button></form>${id?`<div id="i2"></div><details id="eqd"><summary>Équivalent dans l'autre magasin <u>Choisir</u></summary><form id="eqf" autocomplete="off"><label class="f">Produit à relier<input id="eqn" list="names" placeholder="Nom du produit"></label><p id="eqo" class="warn" role="status" hidden></p><button class="soft wide">Relier</button></form></details><details id="ed"><summary>Fiche du produit <u>Modifier</u></summary><form id="ef" autocomplete="off"><label class="f">Nom<input id="en" value="${esc(p.name)}"></label>${catSel('ec',p.cat)}<label class="f">Note<textarea id="et" rows="3">${esc(p.note||'')}</textarea></label><p id="eo" class="warn" role="status" hidden></p><button class="soft wide">Enregistrer la fiche</button></form></details>`:''}`;
 if(d)for(const k in d)if($(k))$(k).value=d[k];
 if(d&&$('fd').value!==today())delete $('fd').dataset.auto;const fd=$('fq').closest('details');if(fd&&$('fq').value!==String(sz).replace('.',','))fd.open=true;
 $('fd').oninput=()=>{delete $('fd').dataset.auto};
 if(id){$('eqf').onsubmit=ev=>{ev.preventDefault();const t=twin($('eqn').value,id),p=P.get(id),no=m=>{$('eqo').hidden=false;$('eqo').textContent=m};if(!t)return no('Choisis un produit déjà dans ta base.');if(!['N','C'].some(s=>cur(p,s)&&cur(t,ot(s))))return no('Ces deux produits n\'ont pas de prix dans deux magasins différents.');$('eqd').open=false;$('eqn').value='';$('eqo').hidden=true;link(id,t.id)};$('ef').onsubmit=edit;$('ed').open=$('en').value!==p.name||$('ec').value!==(p.cat||'')||$('et').value!==(p.note||'')}
 $('close').onclick=()=>$('sheet').close();$('f').oninput=say;$('f').onsubmit=add;
 if(!$('sheet').open)$('sheet').showModal();$('sheet').scrollTop=0;if(id)info();say();if(guide&&!name){guide=false;$('fp').focus()}}
function edit(ev){ev.preventDefault();const id=open,p=P.get(id),n=$('en').value.trim(),c=$('ec').value,t=$('et').value.trim(),no=m=>{$('eo').hidden=!m;$('eo').textContent=m};
 if(!n)return no('Le nom ne peut pas être vide.');const w=n!==p.name&&twin(n,id);if(w)return no('Un autre produit porte déjà ce nom : '+w.name+'.');no('');
 const was={name:p.name,cat:p.cat||'',note:p.note||'',old:p.old||[]},now={name:n,cat:c,note:t,old:n===p.name||was.old.includes(p.name)?was.old:[...was.old,p.name]};
 const go=v=>{P.set(id,{...P.get(id),...v});if(open===id&&$('ht')){$('ht').textContent=nice(v.name);$('en').value=v.name;$('ec').value=v.cat;$('et').value=v.note}draw();return editProduct(id,()=>v)};
 $('ed').open=false;go(now).then(k=>k&&toast('Fiche modifiée.',()=>go(was)))}
function info(){const p=P.get(open);if(!p||!$('i1'))return;const w=win(p),n=re(p,'N'),c=re(p,'C'),k=esc(open),hs=$('i2').querySelector('details')?.open;
 const big=s=>{const f=ref(p,s),e=f?.e,g=w?.s===s;return `<div class="card duo ${g?'pos':''}" data-mag="${s}"><h2>${ST[s]}</h2><div>${e?`<p>${px(e.p)}</p><p class="mute">${perT(e)||'Format inconnu'}<br>${e.v?'<span class="warn">À vérifier</span><br>':''}${e.d?'Vu le '+esc(day(e.d)):'Date inconnue'}<br>${OR[e.o]||'Origine inconnue'}${f.m?'<br>Équivalent : '+esc(nice(f.p.name)):''}</p>`:'<p class="mute">Pas de prix</p>'}</div></div>`};
 $('i1').innerHTML=`<div class="two">${big('N')}${big('C')}</div>${w?`<p class="ok say">Moins cher à ${ST[w.s]} de ${eur(w.d)}${w.t}</p>`:n&&c?`<p class="mute say">${n.v||c.v?'Pas de comparaison : un des prix est à vérifier.':diff(n,c)?'Même prix dans les deux magasins.':'Pas de comparaison sûre : il manque un format.'}</p>`:''}${['N','C'].map(s=>{const e=drv(p,s);return e?`<p class="mute say">Drive ${ST[s]} : ${eur(e.p)}${per(e)?' ('+perT(e)+')':''}${e.v?', à vérifier':''}. Gardé à part, pas compté.</p>`:''}).join('')}`;
 const h=list(p),m=Math.max(...h.map(e=>e.p),.01),pr=promoList(open),po=promoList(open,true),mt=mate(p),cd=cands(p),sm=same(p).filter(x=>x.id!==p.lien&&!cd.some(c=>c.id===x.id)),nr=x=>`<span>${esc(nice(x.name))}<small>${['N','C'].map(s=>{const e=cur(x,s);return e&&ST[s]+' '+eur(e.p)+(per(e)?', '+perT(e):'')}).filter(Boolean).join('<br>')}</small></span>`;
 $('i2').innerHTML=`<button class="soft wide" data-list="${k}">${inList(open)?'Retirer de ma liste':'Ajouter à ma liste'}</button>
 ${mt?box('Équivalent relié',`<div class="li">${nr(mt)}<button class="soft" data-unlk="${k}">Délier</button></div>`):cd.length?box('Équivalent à '+ST[lacks(p)]+' ? À toi de valider',cd.map(x=>`<div class="li">${nr(x)}<button class="soft" data-lk="${esc(x.id)}">Relier</button></div>`).join('')):''}
 ${pr?box('Promos',pr):''}${sm.length?box('Produits proches, à comparer avec prudence',sm.map(x=>`<button class="li" data-open="${esc(x.id)}"><span>${esc(nice(x.name))}</span><span class="r num">${['N','C'].map(s=>cur(x,s)&&`<small>${ST[s]} ${eur(cur(x,s).p)}</small>`).filter(Boolean).join('')}</span></button>`).join('')):''}
 <details ${hs?'open':''}><summary>Historique et options <u>Voir</u></summary>${byDate(h).reverse().map(e=>[e,h.indexOf(e)]).map(([e,i])=>`<div class="h" data-mag="${e.s}"><span>${ST[e.s]}<small>${esc(day(e.d))}</small></span><b class="num">${eur(e.p)}</b><span class="bar"><i style="width:${e.p/m*100}%"></i></span><select data-o="${i}" aria-label="Origine du prix">${OR[e.o]?'':'<option value="">Origine inconnue</option>'}${Object.keys(OR).map(k=>`<option value="${k}" ${k===e.o?'selected':''}>${OR[k]}</option>`).join('')}</select><button class="soft" data-v="${i}">${e.v?'Confirmer':'Mettre à vérifier'}</button></div>`).join('')}${po?`<p class="mute gap">Anciennes promos</p>${po}`:''}${p.old?.length?`<p class="mute gap">Ancien nom : ${p.old.map(esc).join(', ')}</p>`:''}${p.note?`<p class="mute gap">${esc(p.note)}</p>`:''}<button class="quiet wide" data-off="${k}">${p.off?'J\'en achète de nouveau':'Je n\'en achète plus'}</button></details>`}
const fmt=()=>{const[u,f]=UN[$('fu').value],q=Math.round((num($('fq').value,6)||0)*f*1e6)/1e6;return q?{q,u}:{q:null,u:null}};
const typed=()=>{const p=Math.round((num($('fp').value)||0)*100)/100;return p>0&&{s:ss,p,...fmt(),d:$('fd').dataset.auto?today():$('fd').value||null,o:$('fo').value}};
function dups(){const n=$('nn').value.trim(),t=twin(n),l=t?[t]:alike(n);
 $('dup').innerHTML=l.length?`<small class="warn">${t?'Ce produit existe déjà. Ouvre-le pour ajouter ton prix.':'Déjà dans ta base ? Ouvre-le pour éviter un doublon.'}</small>`+l.map(p=>`<button type="button" class="li" data-open="${esc(p.id)}"><span>${esc(p.name)}</span></button>`).join(''):'';
 $('fs').disabled=!!t;$('fs').textContent=l.length&&!t?'Créer quand même':'Créer le produit'}
const holes=()=>{const p=P.get(open),{q}=fmt();return p&&q&&!$('fp').value.trim()&&cur(p,ss)&&!cur(p,ss).q?list(p).filter(e=>e.s===ss&&!e.q).length:0};
// prix très loin du dernier connu : on demande de vérifier la virgule
function odd(e,p=P.get(open)){const o=p&&(ok(cur(p,e.s))||ok(re(p,ot(e.s)))||drv(p,e.s));if(!o)return e.p>50?'Prix élevé : vérifie la virgule.':'';
 const u=per(e)&&per(o)&&e.u===o.u,x=u?per(e)/per(o):e.p/o.p;return x>3||x<1/3?`Prix inhabituel : ${eur(e.p)}, contre ${eur(o.p)} connu. Vérifie la virgule${u&&e.q!==o.q?' et le format':''}.`:''}
function say(){if($('fd').dataset.auto&&$('fd').value!==today())$('fd').max=$('fd').value=today();if($('nn'))dups();const h=holes();if(open){$('fs').textContent=h?'Enregistrer le format':'Enregistrer ce prix';if(h){$('say').hidden=false;$('say').className='mute';$('say').textContent=`Ajouté ${h>1?'aux '+h+' prix':'au prix'} ${ST[ss]} sans format. Aucun prix ne change.`;return}}
 const e=typed(),o=$('say'),p=P.get(open),z=e&&odd(e);if(z&&!$('fs').disabled){$('fs').textContent=`Oui, enregistrer ${eur(e.p)}`;o.hidden=false;o.className='warn';o.textContent=z;return}o.hidden=!e||!p;if(o.hidden)return;o.className='mute';
 if(e.d&&e.d>today()){o.textContent='Cette date est dans le futur.';return}
 if(put(list(p),e).r==='dup'){o.textContent='Ce prix est déjà enregistré pour ce jour.';return}
 if(e.o==='drive'){o.textContent='Prix Drive : gardé à part, il ne compte pas dans la comparaison.';return}
 const now=ok(cur(p,ss));if(now&&(e.d||'')<(now.d||'')){o.textContent=`Ira dans l'historique. Ton prix actuel reste ${eur(now.p)}, vu le ${day(now.d)}.`;return}
 const m=[],b=ok(re(p,ot(ss))),a=ok(cur(p,ss)),O=ST[ot(ss)];
 if(b){const r=diff(e,b);m.push(!r?`${O} : ${eur(b.p)}, mais le format manque pour comparer.`:Math.abs(r.d)<.005?`Même prix qu'à ${O}.`:r.d<0?`Moins cher à ${O} : ${eur(b.p)}${r.t?' ('+perT(b)+' contre '+perT(e)+')':''}, ${eur(-r.d)} d'écart${r.t}.`:`Prends-le ici : ${eur(r.d)} de moins qu'à ${O}${r.t}.`)}
 else m.push(`Pas encore de prix sûr à ${O}.`);
 if(a&&(a.q||0)===(e.q||0)&&Math.abs(a.p-e.p)>.004)m.push(e.p>a.p?`En hausse de ${eur(e.p-a.p)} (+${pct((e.p/a.p-1)*100)}) depuis ton dernier prix.`:`En baisse de ${eur(a.p-e.p)} depuis ton dernier prix.`);
 o.className=b&&diff(e,b)?(diff(e,b).d<-.004?'bad':'ok'):'mute';o.textContent=m.join('\n')}
const cleDe=n=>norm(n).replace(/[^a-z0-9]+/g,'-').slice(0,40)+'-'+Math.random().toString(36).slice(2,6);
async function add(ev){ev.preventDefault();const e=typed();
 if($('fq').value.trim()&&!fmt().q){const d=$('fq').closest('details');if(d)d.open=true;$('say').hidden=false;$('say').className='warn';$('say').textContent='Format non compris. Tape un seul nombre, par exemple 500, ou laisse vide.';return $('fq').focus()}
 if(!e&&holes()){const id=open,{q,u}=fmt(),s=ss,fx=l=>l.map(x=>x.s===s&&!x.q?{...x,q,u}:x);P.set(id,{...P.get(id),prices:fx(list(P.get(id)))});sheet(id,'',null,s);draw();if(await editProduct(id,d=>({prices:fx(d.prices||[])})))toast('Format enregistré.');return}
 if(!e){$('say').hidden=false;$('say').textContent='Tape un prix, par exemple 1,24.';return $('fp').focus()}
 if(e.d&&e.d>today()){$('say').hidden=false;$('say').textContent='Cette date est dans le futur.';return $('fd').focus()}
 if(!open){const n=$('nn').value.trim();if(!n)return $('nn').focus();if(twin(n))return dups();keep(e);const id=cleDe(n);
  const c=$('nc').value,doc={name:n,prices:[e],...(c?{cat:c}:{})};P.set(id,{...doc,id});$('q').value=q='';brouillon(null);const lb=deLibre||libreNom(n)?.[0],lx=lb&&L.get(lb),tape=Object.fromEntries(['fp','fo','fd','fq','fu','nn','nc'].map(i=>[i,$(i).value]));deLibre=null;sheet(id,'',null,ss);draw();if(await save('products/'+id,()=>db.doc('products/'+id).set(doc))){if(lx?.on){setStock(id,{left:'',qty:lx.qty,done:lx.done,extra:true});setLibre(lb,{...lx,on:false,done:false,qty:1})}toast('Produit enregistré.')}else if(open===id){const m=T.textContent;sheet(null,n,tape,e.s);deLibre=lb||null;noter();toast(m)}return}
 const id=open,p=P.get(id),up=ok(cur(p,ss)),a=put(list(p),e);if(a.r==='dup')return say();
 const live=e.o!=='drive'&&up&&(e.d||'')>=(up.d||''),vu=live&&p.vu?.[e.s]&&p.vu[e.s]!==e.p?p.vu[e.s]:null,oubli=v=>vu?{vu:{...v,[e.s]:null}}:{}; // le prix a changé : la prochaine hausse sera neuve
 keep(e);const tape=$('fp').value;P.set(id,{...p,prices:a.l,...oubli(p.vu)});$('fp').value='';brouillon(null);say();draw();
 if(!await editProduct(id,d=>({prices:put(d.prices||[],e).l,...oubli(d.vu)}))){if(open===id&&$('fp')){$('fp').value=tape;say()}return}
 a.r==='fill'?toast('Prix déjà connu : je l\'ai seulement complété.')
  :toast(live&&e.p>up.p+.004&&(up.q||0)===(e.q||0)?`Enregistré. Attention, +${eur(e.p-up.p)}.`:'Prix enregistré.',()=>editProduct(id,d=>{const i=d.prices.findLastIndex(x=>eq(x,e));if(i<0)return{};d.prices.splice(i,1);return{prices:d.prices,annule:[...(d.annule||[]),stockage.cle(e)],...(vu?{vu:{...d.vu,[e.s]:vu}}:{})}}))}
function keep(e){memo=e.o==='ticket'&&e.d?{d:e.d,t:Date.now()}:null}

// --- clics ---
document.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||!ready)return;const d=b.dataset;
 if(b.id==='boule'||b.id==='voile')menu(b.id==='boule'&&!$('ecrans').parentNode.classList.contains('on'));
 else if('prix'in d)noterPrix();
 else if(b.closest('nav'))go(d.v);
 else if('xl'in d)xl(b);
 else if('copie'in d)copier();
 else if('tard'in d){stockage.reporte(7);draw()}
 else if('addp'in d){open=null;$('pd').showModal();promo()}
 else if('closep'in d)$('pd').close();
 else if(b.closest('#store')){choisir(d.s);draw()}
 else if('cat'in d){cat=d.cat;draw()}
 else if(d.miss){miss=d.miss;more=false;draw()}
 else if(d.vu){const p=P.get(d.id),u=rise(p,d.vu),vu={...(p.vu||{}),[d.vu]:p.vu?.[d.vu]===u?.l.p?null:u?.l.p??null};P.set(d.id,{...p,vu});draw();editProduct(d.id,()=>({vu}))}
 else if(d.lk&&open)link(open,d.lk);
 else if(d.unlk)link(d.unlk,null);
 else if(d.ss){const v=Object.fromEntries(['fp','fo','fd','nn','nc','en','ec','et',...(!open||$('fq').value!==$('fq').defaultValue?['fq','fu']:[])].filter(i=>$(i)).map(i=>[i,$(i).value]));sheet(open,'',v,d.ss);noter()}
 else if(d.open){sheet(d.open,'',!open&&$('nn')&&$('sheet').open?Object.fromEntries(['fp','fo','fd',...($('fq').value?['fq','fu']:[])].map(i=>[i,$(i).value])):null,d.st||(!open&&$('sheet').open?ss:null));noter()}
 else if('new'in d)sheet(null,q.trim());
 else if(d.ici){choisir(d.ici);rep=false;draw();scrollTo(0,0)}
 else if('rep'in d){rep=!rep;draw()}
 else if('more'in d){more=!more;draw()}
 else if(d.go)go(d.go);
 else if(d.q){const p={id:d.id,...P.get(d.id)};setStock(d.id,{...st(d.id),qty:Math.min(99,Math.max(1,qty(p)+ +d.q))})}
 else if(d.libre!==undefined)addLibre(d.libre);
 else if(d.lx)toast('Retiré de la liste.',setLibre(d.lx,{...L.get(d.lx),on:false,done:false}));
 else if(d.lq){const x=L.get(d.id);setLibre(d.id,{...x,qty:Math.min(99,Math.max(1,x.qty+ +d.lq))})}
 else if(d.lf){deLibre=d.lf;sheet(null,L.get(d.lf).name)}
 else if('end'in d){[...L.values()].some(x=>x.on&&x.done)?finir():ranger()}
 else if('closef'in d)$('fin').close();
 else if(d.fs){fs=d.fs;finMag()}
 else if(d.list){const i=inList(d.list),u=setStock(d.list,i?{left:'',qty:0,done:false,extra:false}:{...st(d.list),extra:true});toast(i?'Retiré de la liste.':'Ajouté à la liste.',u)}
 else if(d.off){const id=d.off,v=!P.get(id).off;P.set(id,{...P.get(id),off:v});if(v)setStock(id,{left:'',qty:0,done:false,extra:false});draw();editProduct(id,()=>({off:v}))}
 else if(d.v&&open){const i=+d.v,id=open,e=list(P.get(id))[i];if(!e)return;const f=l=>{const j=at(l,e,i);return l.map((x,k)=>k===j?{...x,v:!e.v}:x)};P.set(id,{...P.get(id),prices:f(list(P.get(id)))});draw();editProduct(id,x=>({prices:f(x.prices)}))}
 else if(d.arch){const id=d.arch,set=v=>{R.set(id,{...R.get(id),arch:v});draw();save('promos/'+id,()=>db.doc('promos/'+id).update({arch:v}))},was=R.get(id).arch||null;set(was?null:today());toast(was?'Promo remise en cours.':'Promo archivée, rien n\'est effacé.',()=>set(was))}
});
document.addEventListener('change',ev=>{const k=ev.target.dataset?.o,id=open;if(k===undefined||!id)return;const e=list(P.get(id))[+k],o=ev.target.value;if(!e||!o)return;
 const f=l=>{const j=at(l,e,+k);return l.map((x,i)=>i===j?{...x,o}:x)},dr=(e.o==='drive')!==(o==='drive');if(dr&&put(list(P.get(id)).filter(x=>x!==e),{...e,o}).r!=='new'){draw();return toast('Ce prix existe déjà avec cette origine. Rien n\'est changé.')}
 P.set(id,{...P.get(id),prices:f(list(P.get(id)))});draw();editProduct(id,x=>({prices:f(x.prices),...(dr?{annule:[...(x.annule||[]),stockage.cle(e)]}:{})}))});
document.addEventListener('click',()=>{if(store==='C')choisir('C')});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&store==='C'&&!open&&!document.querySelector('dialog[open]')&&!enCours()){choisir('N');draw()}});
document.addEventListener('change',e=>{const i=e.target.dataset?.ld;if(i)setLibre(i,{...L.get(i),done:e.target.checked});if('imp'in(e.target.dataset||{}))importer(e.target)});
document.addEventListener('change',e=>{const id=e.target.dataset?.done;if(id)setStock(id,{...st(id),done:e.target.checked})});
$('q').oninput=()=>{q=$('q').value;draw()};
// une fiche rouverte aussitôt garde son produit
$('sheet').addEventListener('close',()=>{if($('sheet').open)return;open=null;deLibre=null;brouillon(null)});
$('sheet').addEventListener('input',()=>noter());$('sheet').addEventListener('change',()=>noter());
for(const i of['sheet','pd','fin'])$(i).addEventListener('click',e=>{if(e.target===$(i)){const b=$(i).getBoundingClientRect();if(e.clientY<b.top||e.clientX<b.left||e.clientX>b.right||e.clientY>b.bottom)$(i).close()}});
// les titres de colonnes restent collés sous l'en-tête
function haut(){const c=tab==='liste'&&document.querySelector('.cart');document.documentElement.style.setProperty('--bh',(c?c.offsetHeight:94)+'px');document.documentElement.style.setProperty('--th',document.querySelector('header').offsetHeight+'px')}
addEventListener('resize',haut);document.fonts?.ready.then(haut);
// les boutons du bas s'effacent quand on descend, et reviennent dès qu'on remonte ou qu'on arrive en bas
let y0=0;const efface=v=>document.documentElement.classList.toggle('bas',v);
addEventListener('scroll',()=>{const y=scrollY;if($('boule').getAttribute('aria-expanded')==='true')return;
 if(y<60||y+innerHeight>document.documentElement.scrollHeight-40||y<y0-6){efface(false);y0=y}else if(y>y0+12){efface(true);y0=y}},{passive:true});
document.querySelector('nav').addEventListener('focusin',()=>efface(false));
// « Ajouter un prix » : on écrit le nom, on touche le produit, la fiche s'ouvre sur la case du prix
let guide=false;
function noterPrix(){go('rayon');guide=true;cat='';draw();$('q').focus()}
// le bouton rond : ouvre ou ferme le choix des écrans
function menu(v){if(v)ferme();$('ecrans').parentNode.classList.toggle('on',v);$('boule').setAttribute('aria-expanded',v);$('bt').textContent=v?'Fermer':'Menu'}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('boule').getAttribute('aria-expanded')==='true'){menu(false);$('boule').focus()}});
function go(v){menu(false);tab=v;more=guide=rep=false;if(v==='completer')miss=null;$('q').value=q='';if((location.hash.slice(1)||'rayon')!==v)location.hash=v;draw();if(v==='reglages')regl();scrollTo(0,0);y0=0;efface(false)}
addEventListener('hashchange',()=>{const v=location.hash.slice(1)||'rayon';if($('v-'+v)&&v!==tab)go(v)});

// --- fin des courses : demande le prix des articles hors base qui sont dans le chariot, puis range ---
let fs='N',sur=false;
function ranger(m='Courses rangées.'){const u=all().filter(p=>inList(p.id)&&st(p.id).done).map(p=>setStock(p.id,{left:'',qty:0,done:false,extra:false}));for(const[i,x]of[...L])if(x.on&&x.done)u.push(setLibre(i,{...x,on:false,done:false,qty:1}));toast(m,()=>u.forEach(f=>f()))}
const finDit=m=>{sur=false;$('fin-o').hidden=!m;$('fin-o').textContent=m||'';$('fin-b').textContent='Ranger mes courses'};
function finMag(){$('fin').dataset.mag=fs;document.querySelectorAll('#fin [data-fs]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.fs===fs));finDit()}
function finir(){fs=store;$('fin-l').innerHTML=[...L].filter(([,x])=>x.on&&x.done).map(([i,x])=>`<label class="f"><span class="nom">${esc(x.name)}</span>${x.qty>1?`Prix d'un seul (tu en as ${x.qty})`:'Prix'}<input data-fp="${esc(i)}" inputmode="decimal" placeholder="0,00"></label>`).join('');finMag();$('fin-b').disabled=false;$('fin').showModal()}
$('fin-f').oninput=()=>finDit();
$('fin-f').onsubmit=async ev=>{ev.preventDefault();if($('fin-b').disabled)return;const a=[];
 for(const c of document.querySelectorAll('#fin [data-fp]')){if(!c.value.trim())continue;const x=L.get(c.dataset.fp),p=Math.round((num(c.value)||0)*100)/100;if(!(p>0)){finDit(`Prix non compris pour « ${x.name} ». Tape par exemple 1,24, ou laisse vide.`);return c.focus()}
  a.push({i:c.dataset.fp,x,t:twin(x.name),e:{s:fs,p,q:null,u:null,d:today(),o:'rayon'}})}
 const z=a.map(y=>({n:y.x.name,m:odd(y.e,y.t)})).filter(y=>y.m);if(z.length&&!sur){finDit(z.map(y=>`${y.n} : ${y.m}`).join(' '));sur=true;$('fin-b').textContent='Oui, c\'est bon';return}
 $('fin-b').disabled=true;let n=0;
 for(const{i,x,t,e}of a){const id=t?t.id:cleDe(x.name);let k;
  if(t){P.set(id,{...P.get(id),prices:put(list(P.get(id)),e).l});k=await editProduct(id,d=>({prices:put(d.prices||[],e).l}))}
  else{const doc={name:x.name,prices:[e]};P.set(id,{...doc,id});k=await save('products/'+id,()=>db.doc('products/'+id).set(doc))}
  if(!k){$('fin-b').disabled=false;return}
  n++;setStock(id,{left:'',qty:x.qty,done:true,extra:true});setLibre(i,{...x,on:false,done:false,qty:1});document.querySelector(`#fin [data-fp="${CSS.escape(i)}"]`)?.closest('label').remove()}
 $('fin').close();ranger(n?`Courses rangées, ${n} prix enregistré${n>1?'s':''}.`:undefined)};

// --- promos ---
function promo(){const k=$('pf-k').value,a=num($('pf-a').value),b=num($('pf-b').value),n=k==='lot'?num($('pf-q').value):null;
 $('pf-bl').textContent={prix:'Prix promo (€)',deux:'Remise sur le 2e (%)',lot:'Prix du lot (€)'}[k];$('pf-ql').hidden=k!=='lot';
 const p=twin($('pf-n').value),good=a&&b&&(k!=='deux'||b<=100)&&(k!=='lot'||n>=2&&n%1===0);
 const r=good&&{pid:p?.id||null,name:p?.name||$('pf-n').value.trim(),s:$('pf-s').value,k,a,b,n,d:today()};let t='';
 if(r){const o=p&&ok(cur(p,ot(r.s)));t=`Vrai prix à l'unité : ${eur(pu(r))} au lieu de ${eur(a)}.`;if(pu(r)>=a)t+=' Ce n\'est pas une bonne affaire.';
  const own=p&&ok(cur(p,r.s));if(o&&own&&own.q&&own.q===o.q)t+=pu(r)<o.p?` Moins cher que ${ST[ot(r.s)]} (${eur(o.p)}).`:` ${ST[ot(r.s)]} reste à ${eur(o.p)}.`}
 $('pf-o').textContent=t;return r}
$('pf').oninput=promo;
$('pf').onsubmit=e=>{e.preventDefault();const r=promo();
 if(r&&pu(r)>=r.a){$('pf-o').textContent='Une promo doit être moins chère que le prix normal. Vérifie les deux prix.';return}
 if(r&&[...R.values()].some(x=>!x.arch&&x.s===r.s&&x.k===r.k&&x.a===r.a&&x.b===r.b&&(x.n||0)===(r.n||0)&&(r.pid?x.pid===r.pid:cl(x.name)===cl(r.name)))){$('pf-o').textContent='Cette promo est déjà enregistrée.';return}if(!r||!r.name||!ready){$('pf-o').textContent='Remplis le produit et les prix pour ajouter la promo.';return}
 const id='p'+Date.now().toString(36);R.set(id,r);$('pf').reset();promo();$('pd').close();draw();save('promos/'+id,()=>db.doc('promos/'+id).set(r)).then(k=>k&&toast('Promo enregistrée.'))};

// --- export ---
const xl=async b=>{b.disabled=true;try{
 if(!self.XLSX)await new Promise((y,n)=>{const s=document.createElement('script');s.src='xlsx.full.min.js';s.onload=y;s.onerror=n;document.head.append(s)});
 const w=XLSX.utils.book_new(),sh=(n,a,c)=>{const s=XLSX.utils.json_to_sheet(a);s['!cols']=c.map(x=>({wch:x}));XLSX.utils.book_append_sheet(w,s,n)};
 sh('Prix actuels',all().map(p=>{const n=cur(p,'N'),c=cur(p,'C'),v=win(p);return{Produit:p.name,Rayon:p.cat||'','Netto (€)':n?.p??null,'Carrefour (€)':c?.p??null,'Netto au kg, L ou pièce':per(n),'Carrefour au kg, L ou pièce':per(c),'Moins cher':v?ST[v.s]:'Non comparable ou égal','À vérifier':n?.v||c?.v?'Oui':'',Équivalent:mate(p)?.name||'',Remarque:p.note||''}}),[44,20,11,13,22,26,22,11,40,50]);
 sh('Historique',all().flatMap(p=>list(p).map(e=>({Produit:p.name,Magasin:ST[e.s],Date:day(e.d),'Prix (€)':e.p,Format:e.q??null,Unité:e.u||'','À vérifier':e.v?'Oui':'',Origine:OR[e.o]||'Inconnue'}))),[44,12,14,10,10,8,11,12]);
 sh('Promos',[...R.values()].map(r=>({Produit:r.name,Magasin:ST[r.s],Offre:pt(r),'Prix normal (€)':r.a,'Prix promo par unité (€)':Math.round(pu(r)*100)/100,'Vue le':day(r.d),Remarque:r.note||'','Archivée le':r.arch?day(r.arch):''})),[44,12,34,15,22,12,40,12]);
 await dl.save({filename:'Mes prix '+today()+'.xlsx',data:new Blob([XLSX.write(w,{type:'array',bookType:'xlsx'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})})
 }catch(e){toast('Export non terminé. Réessaie si tu ne l\'as pas annulé.')}b.disabled=false};

// --- réglages : sauvegarde ---
const alerte=()=>{const c=stockage.copie();return P.size>0&&(!c||new Date(today())-new Date(c)>30*864e5)};
function regl(){const n=stockage.nombre(),co=stockage.copie();
 $('v-reglages').innerHTML=box('Tes données',`<p>${n.produits} produits, ${n.prix} prix, ${n.promos} promo${n.promos>1?'s':''}.</p><p class="mute gap">Elles sont seulement dans ce téléphone. Fais une copie de temps en temps et garde-la ailleurs : mail, iCloud, Drive…<br>${co?'Dernière copie : '+esc(day(co))+'.':'<span class="warn">Aucune copie pour l\'instant.</span>'}</p><button class="prim wide" data-copie>Faire une copie</button><label class="pick">Importer une copie<input type="file" data-imp accept=".json,application/json" aria-label="Importer une copie"></label><p class="mute gap">Importer ajoute et met à jour. Aucun produit ni aucun prix n'est effacé.</p>`)
 +box('En cas de problème',`<details><summary>L'appli est vide, ou j'ai changé de téléphone <u>Voir</u></summary><p class="gap">Touche « Importer une copie » plus haut et choisis ta dernière copie, un fichier « Sauvegarde_prix ». Sans copie gardée ailleurs, les prix d'un téléphone perdu ne peuvent pas être retrouvés.</p></details><details><summary>La nouvelle version ne marche pas <u>Voir</u></summary><p class="gap">Ne supprime pas l'appli : tu perdrais tes prix. Fais une copie si tu peux, puis écris à Claude : « Reviens à la version précédente de Mes prix, sans toucher à mes données. » Ferme et rouvre ensuite l'appli deux fois.</p></details><details><summary>Lire mes prix sans l'appli <u>Voir</u></summary><p class="gap">Dans Comparer, tout en bas, « Exporter en Excel » crée un tableau de tes prix. Il sert à les lire. Pour les remettre dans l'appli, il faut une copie.</p></details>`)}
async function importer(t){const f=t.files[0];t.value='';if(!f)return;let d;try{d=stockage.lire(await f.text())}catch(e){return toast('Ce fichier n\'est pas une sauvegarde de tes prix.')}
 const a=stockage.nombre();try{stockage.fusionner(d)}catch(e){stockage.relire();return toast('L\'import a échoué, rien n\'a changé.')}const b=stockage.nombre();if(!a.produits&&b.produits)stockage.copie(today());if($('v-reglages').firstChild)regl();draw();
 stockage.repare();draw();toast(`Import terminé : ${b.produits} produits (+${b.produits-a.produits}), ${b.prix} prix (+${b.prix-a.prix}).`)}

// --- démarrage ---
{const h=location.hash.slice(1);if($('v-'+h))tab=h;dl=fichiers;db=stockage;let n=0;
 const sub=(c,m)=>db.collection(c).onSnapshot(s=>{m.clear();s.docs.forEach(d=>m.set(d.id,m===P?{...d.data(),id:d.id}:d.data()));if(++n>=4){ready=1;draw()}});
 sub('products',P);sub('stock',S);sub('promos',R);sub('libre',L)}
if(stockage.abime){const c=stockage.secours();$('ab-s').hidden=!c;$('ab-t').textContent=c?`Une copie automatique du ${day(c.jour)} existe dans ce téléphone.`:'Importe ta dernière copie pour retrouver tes prix.';$('ab-s').onclick=()=>{try{stockage.fusionner(c);stockage.repare();draw();toast('Tes prix sont revenus.')}catch(e){toast('La copie automatique est illisible aussi. Importe ta copie.')}}}
{let b=null;try{b=JSON.parse(localStorage.getItem('prix-brouillon'))}catch(e){}if(b&&Date.now()-b.t<864e5&&(b.id?P.has(b.id):b.v?.nn!==undefined)){sheet(b.id,b.v.nn||'',b.v,b.ss==='C'?'C':'N');toast('J\'ai gardé ce que tu étais en train de taper.')}else brouillon(null)}
// cherche une nouvelle version à l'ouverture et au retour dans l'appli
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').then(r=>{const f=()=>{if(!document.hidden)r.update().catch(()=>{})};f();document.addEventListener('visibilitychange',f)}).catch(()=>{});
}
