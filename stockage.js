// Les prix sont gardés dans cet appareil. Chaque fiche a une heure de modification, pour pouvoir fusionner deux appareils.
// Règle : aucune fiche n'est jamais effacée, et une fusion ne perd jamais un prix.
const stockage=(()=>{
 const CLE='prix-donnees',vues=new Set();let local=()=>{};
 const charger=()=>{const t=localStorage.getItem(CLE),x=t?JSON.parse(t):{};return{donnees:x.donnees||{},temps:x.temps||{}}};
 let E=charger();
 const annoncer=c=>vues.forEach(v=>{if(!c||v.c===c)v.f()});
 // On relit avant d'écrire, pour ne pas écraser un autre onglet ouvert.
 const garder=(n,c)=>{localStorage.setItem(CLE,JSON.stringify(n));E=n;annoncer(c)};
 const poser=(n,k,v)=>{n.temps[k]=Math.max(Date.now(),(n.temps[k]||0)+1);n.donnees[k]=v};
 addEventListener('storage',e=>{if(e.key===CLE){E=charger();annoncer()}});
 navigator.storage?.persist?.().catch(()=>{});
 const ok=o=>o&&typeof o==='object'&&!Array.isArray(o),UN=['kg','L','pièce','m'],jour=d=>d==null||/^\d{4}-\d\d-\d\d$/.test(d),mag=s=>s==='N'||s==='C',nb=x=>Number.isFinite(x);
 const prix=e=>ok(e)&&mag(e.s)&&nb(e.p)&&jour(e.d)&&(e.q==null||nb(e.q)&&UN.includes(e.u));
 const BON={products:v=>typeof v.name==='string'&&Array.isArray(v.prices)&&v.prices.every(prix),promos:v=>mag(v.s)&&nb(v.a)&&nb(v.b)&&['prix','deux','lot'].includes(v.k)&&(v.k!=='lot'||nb(v.n))&&jour(v.d)&&jour(v.arch),
  stock:v=>typeof (v.left??'')==='string'&&nb(v.qty??0),libre:v=>typeof v.name==='string'&&nb(v.qty)};
 function valider(d){if(!ok(d))throw Error('format');const o={};
  for(const[k,v]of Object.entries(d)){const m=/^(products|promos|stock|libre)\/[\w.~-]+$/.exec(k);if(!m||!ok(v)||!BON[m[1]](v))throw Error('format');o[k]=v}return o}
 // Même magasin, même prix, même jour = même ligne. Rend la fiche la plus récente, complétée des prix qu'elle n'a pas.
 const cle=e=>[e.s,e.p,e.d||''].join('|');
 function unir(neuf,vieux){const vu={};for(const k of[...neuf.prices.map(cle),...(neuf.annule||[])])vu[k]=(vu[k]||0)+1;
  const plus=vieux.prices.filter(e=>{const k=cle(e);if(vu[k]>0){vu[k]--;return false}return true}),old=[...new Set([...(neuf.old||[]),...(vieux.old||[]),...(vieux.name!==neuf.name?[vieux.name]:[])])].filter(x=>x!==neuf.name),nom=old.length>(neuf.old||[]).length;
  return plus.length||nom?{...neuf,prices:[...plus,...neuf.prices],...(old.length?{old}:{})}:null}
 return{cle,
  doc:k=>({get:async()=>{const v=charger().donnees[k];return{exists:!!v,data:()=>v}},
   set:async v=>{const n=charger();poser(n,k,structuredClone(v));garder(n,k.split('/')[0]);local()},
   update:async v=>{const n=charger();if(!n.donnees[k])throw Error('absent');poser(n,k,{...n.donnees[k],...structuredClone(v)});garder(n,k.split('/')[0]);local()}}),
  collection:c=>({onSnapshot:f=>{const g=()=>f({docs:Object.keys(E.donnees).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.slice(c.length+1),data:()=>E.donnees[k]}))});vues.add({c,f:g});g()}}),
  nombre:()=>{const v=Object.entries(E.donnees),p=v.filter(([k])=>k.startsWith('products/'));return{produits:p.length,prix:p.reduce((t,[,x])=>t+x.prices.length,0),promos:v.filter(([k])=>k.startsWith('promos/')).length}},
  exporter:()=>JSON.stringify({appli:'mes-prix',version:1,...charger()}),
  lire(t){const x=JSON.parse(t);if(x?.appli!=='mes-prix')throw Error('format');return{donnees:valider(x.donnees),temps:ok(x.temps)?x.temps:{}}},
  // Garde la version la plus récente de chaque fiche, sans perdre de prix. Dit si cet appareil a du plus récent à envoyer.
  fusionner(r,importe=false){const n=charger(),d=valider(r.donnees);let recu=false;
   for(const[k,v]of Object.entries(d)){const t=nb(r.temps[k])?r.temps[k]:1,a=n.donnees[k],ta=n.temps[k]||0;
    if(!a){n.donnees[k]=v;n.temps[k]=t;recu=true;continue}
    const plus=t>ta;let g=plus?v:a;if(k.startsWith('products/')){const u=unir(g,plus?a:v);if(u){n.donnees[k]=u;n.temps[k]=Math.max(t,ta)+1;recu=true;continue}}
    if(plus){n.donnees[k]=v;n.temps[k]=t;recu=true}}
   if(recu)garder(n);if(recu&&importe)local();return{etat:n,envoyer:Object.keys(n.temps).some(k=>n.temps[k]>(r.temps[k]||0))}},
  surChangement:f=>{local=f},
  copie:d=>{try{if(d)localStorage.setItem('prix-copie',d);return localStorage.getItem('prix-copie')}catch(e){return null}}
 }})();
// Sur téléphone : feuille de partage (« Enregistrer dans Fichiers »). Sur ordinateur : téléchargement.
const fichiers={async save({filename,data}){
 const f=new File([data],filename,{type:data.type});
 if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});return}
 const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}};
