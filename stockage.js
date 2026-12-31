// Les prix sont gardés dans ce téléphone. Chaque fiche a une heure de modification, pour importer une copie sans rien écraser de plus récent.
// Règle : aucune fiche n'est jamais effacée, et un import ne perd jamais un prix.
const stockage=(()=>{
 const CLE='prix-donnees',vues=new Set();let abime=false;const ecrire=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},ilya=n=>{const d=new Date;d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
 const charger=()=>{const t=localStorage.getItem(CLE),x=t?JSON.parse(t):{};return{donnees:x.donnees||{},temps:x.temps||{}}};
 // Données illisibles : on les met de côté sans les effacer, et l'appli propose de reprendre une copie.
 let E;try{E=charger();if(typeof E.donnees!=='object')throw 0}catch(e){abime=true;const t=localStorage.getItem(CLE);try{localStorage.setItem('prix-abime-'+Date.now(),t);localStorage.removeItem(CLE)}catch(e){}E={donnees:{},temps:{}}}
 // Une copie automatique par jour, dans ce téléphone : elle sert si les données s'abîment, pas si le téléphone est perdu.
 const secours=()=>{try{const x=JSON.parse(localStorage.getItem('prix-secours'));return x?.donnees&&x.jour?x:null}catch(e){return null}};
 if(!abime&&Object.keys(E.donnees).length&&secours()?.jour!==ilya(0))ecrire('prix-secours',JSON.stringify({jour:ilya(0),...E}));
 if(!abime&&localStorage.getItem('prix-a-reparer'))abime=true;if(abime)ecrire('prix-a-reparer','1');
 const annoncer=c=>vues.forEach(v=>{if(!c||v.c===c)v.f()});
 // On relit avant d'écrire, pour ne pas écraser un autre onglet ouvert.
 // Mémoire pleine : on libère d'abord la copie automatique, les vrais prix passent avant.
 const garder=(n,c)=>{const t=JSON.stringify(n);try{localStorage.setItem(CLE,t)}catch(e){localStorage.removeItem('prix-secours');localStorage.setItem(CLE,t)}E=n;annoncer(c)};
 const poser=(n,k,v)=>{n.temps[k]=Math.max(Date.now(),(n.temps[k]||0)+1);n.donnees[k]=v};
 addEventListener('storage',e=>{if(e.key===CLE)try{E=charger();annoncer()}catch(x){}});
 navigator.storage?.persist?.().catch(()=>{});
 const ok=o=>o&&typeof o==='object'&&!Array.isArray(o),UN=['kg','L','pièce','m'],jour=d=>d==null||/^\d{4}-\d\d-\d\d$/.test(d),mag=s=>s==='N'||s==='C',nb=x=>Number.isFinite(x);
 const txt=x=>x==null||typeof x==='string',oui=x=>x==null||typeof x==='boolean',txts=x=>x==null||Array.isArray(x)&&x.every(y=>typeof y==='string'),nbr=x=>x==null||nb(x);
 const prix=e=>ok(e)&&mag(e.s)&&nb(e.p)&&e.p>0&&jour(e.d)&&(e.q==null||nb(e.q)&&e.q>0&&UN.includes(e.u))&&(e.o==null||['rayon','ticket','drive'].includes(e.o))&&oui(e.v);
 const BON={products:v=>typeof v.name==='string'&&Array.isArray(v.prices)&&v.prices.every(prix)&&['cat','note','lien','fam'].every(k=>txt(v[k]))&&txts(v.old)&&txts(v.annule)&&nbr(v.habit)&&oui(v.off)&&(v.vu==null||ok(v.vu)&&Object.values(v.vu).every(nbr)),
  promos:v=>mag(v.s)&&nb(v.a)&&nb(v.b)&&['prix','deux','lot'].includes(v.k)&&(v.k!=='lot'||nb(v.n)&&v.n>1)&&jour(v.d)&&jour(v.arch)&&['pid','name','note'].every(k=>txt(v[k])),
  stock:v=>txt(v.left)&&nbr(v.qty)&&oui(v.done)&&oui(v.extra),libre:v=>typeof v.name==='string'&&nb(v.qty)&&oui(v.done)&&oui(v.on)};
 function valider(d){if(!ok(d))throw Error('format');const o={};
  for(const[k,v]of Object.entries(d)){const m=/^(products|promos|stock|libre)\/[\w.~-]+$/.exec(k);if(!m||!ok(v)||!BON[m[1]](v))throw Error('format');o[k]=v}return o}
 // Même magasin, même prix, même jour = même ligne, mais le Drive reste à part.
 // Rend la fiche la plus récente, complétée des prix, formats et origines que seule l'autre connaît.
 const cle=e=>[e.s,e.p,e.d||'',e.o==='drive'?'drive':''].join('|');
 function unir(neuf,vieux){let change=false;const prices=neuf.prices.map(e=>({...e})),libres=prices.map(e=>({e,k:cle(e)})),annule=[...(neuf.annule||[])],plus=[];
  for(const v of vieux.prices){const k=cle(v),i=libres.findIndex(x=>x.k===k);
   if(i>=0){const{e}=libres.splice(i,1)[0];if(!e.q&&v.q){e.q=v.q;e.u=v.u;change=true}if(!e.o&&v.o){e.o=v.o;change=true}continue}
   const a=annule.indexOf(k);if(a>=0){annule.splice(a,1);continue}plus.push(v);change=true}
  const old=[...new Set([...(neuf.old||[]),...(vieux.old||[]),...(vieux.name!==neuf.name?[vieux.name]:[])])].filter(x=>x!==neuf.name);if(old.length>(neuf.old||[]).length)change=true;
  return change?{...neuf,prices:[...plus,...prices],...(old.length?{old}:{})}:null}
 return{cle,secours,get abime(){return abime},
  repare(){abime=false;localStorage.removeItem('prix-a-reparer')},
  relire(){try{E=charger()}catch(e){}annoncer()},
  // rappel de copie remis à plus tard
  reporte(n){try{if(n)localStorage.setItem('prix-rappel',ilya(n));return localStorage.getItem('prix-rappel')||''}catch(e){return''}},
  doc:k=>({get:async()=>{const v=charger().donnees[k];return{exists:!!v,data:()=>v}},
   set:async v=>{const n=charger();poser(n,k,structuredClone(v));garder(n,k.split('/')[0])},
   update:async v=>{const n=charger();if(!n.donnees[k])throw Error('absent');poser(n,k,{...n.donnees[k],...structuredClone(v)});garder(n,k.split('/')[0])}}),
  collection:c=>({onSnapshot:f=>{const g=()=>f({docs:Object.keys(E.donnees).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.slice(c.length+1),data:()=>E.donnees[k]}))});vues.add({c,f:g});g()}}),
  nombre:()=>{const v=Object.entries(E.donnees),p=v.filter(([k])=>k.startsWith('products/'));return{produits:p.length,prix:p.reduce((t,[,x])=>t+x.prices.length,0),promos:v.filter(([k])=>k.startsWith('promos/')).length}},
  exporter:()=>JSON.stringify({appli:'mes-prix',version:1,...charger()}),
  lire(t){const x=JSON.parse(t);if(x?.appli!=='mes-prix')throw Error('format');return{donnees:valider(x.donnees),temps:ok(x.temps)?x.temps:{}}},
  // Import : garde la version la plus récente de chaque fiche, sans perdre de prix.
  fusionner(r){const n=charger(),d=valider(r.donnees);let recu=false;
   for(const[k,v]of Object.entries(d)){const t=nb(r.temps?.[k])?r.temps[k]:1,a=n.donnees[k],ta=n.temps[k]||0;
    if(!a){n.donnees[k]=v;n.temps[k]=t;recu=true;continue}
    const plus=t>ta;let g=plus?v:a;if(k.startsWith('products/')){const u=unir(g,plus?a:v);if(u){n.donnees[k]=u;n.temps[k]=Math.max(t,ta)+1;recu=true;continue}}
    if(plus){n.donnees[k]=v;n.temps[k]=t;recu=true}}
   if(recu)garder(n);return recu},
  copie:d=>{try{if(d)localStorage.setItem('prix-copie',d);return localStorage.getItem('prix-copie')}catch(e){return null}}
 }})();
// Sur téléphone : feuille de partage (« Enregistrer dans Fichiers »). Sur ordinateur : téléchargement.
const fichiers={async save({filename,data}){
 const f=new File([data],filename,{type:data.type});
 if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});return}
 const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}};
