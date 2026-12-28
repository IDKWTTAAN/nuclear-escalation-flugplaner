'use strict';
/* Garage, Startvorschlag und Rang. Alles liegt nur im Browser */
let GA=[],SC={pts:0,ids:[],m:[]};
try{const g=JSON.parse(localStorage.getItem('nefp-garage')||'[]');if(Array.isArray(g))GA=g;const s=JSON.parse(localStorage.getItem('nefp-score')||'null');if(s&&Array.isArray(s.m))SC=s}catch(e){}
const gsave=()=>{try{localStorage.setItem('nefp-garage',JSON.stringify(GA));localStorage.setItem('nefp-score',JSON.stringify(SC))}catch(e){}dispatchEvent(new Event('nefp:save'))};
const own=u=>GA.includes(u);
function updateGarageCount(){
  const badge=$('#garageCount');
  badge.textContent=GA.length;
  badge.hidden=!GA.length;
}
function updateGarageButton(button){
  const u=button.dataset.aircraft, stored=own(u);
  const action=stored?'aus der Garage entfernen':'zur Garage hinzufügen';
  button.title=button.ariaLabel=P[u].n+' '+action;
  button.setAttribute('aria-pressed',String(stored));
  button.textContent=button.classList.contains('gplus')?(stored?'✓':'+'):
    (stored?'✓ In deiner Garage':'+ Zur Garage hinzufügen');
}
function garageButton(u,style){
  const button=el('button',{type:'button',class:style,'data-aircraft':u,
    on:{click:event=>{event.stopPropagation();toggleOwn(u)}}});
  updateGarageButton(button);
  return button;
}
function toggleOwn(u,on=!own(u)){
  GA=on?[...new Set([...GA,u])]:GA.filter(x=>x!==u);
  gsave();
  updateGarageCount();
  for(const button of $$('button[data-aircraft]')){
    if(button.dataset.aircraft===u)updateGarageButton(button);
  }
  if(S.view==='garage')drawGarage();
}
/* Beladung und Werte eines anderen Flugzeugs holen, ohne die Auswahl zu aendern */
function asPlane(u,fn){const p=S.p,f=S.fam;S.p=u;S.fam=null;try{return fn()}finally{S.p=p;S.fam=f}}
const worth=(q,O)=>q.score*(O[q.oi].me&&LV(q.risk)<2?1.7:1);
/* Was lohnt sich ab diesem Startfeld, und mit welchem Flugzeug aus der Garage? */
let adv=null,advN=0;
async function advise(spawn){const my=++advN,fits=u=>P[u]?.lo_&&erasFor(P[u].br).includes(S.era),L=[...new Set([S.p,...GA.filter(fits)])].slice(0,14);adv={spawn,busy:[0,L.length],L:[]};S.tab='auftrag';drawRight();
  for(const u of L){const a=asPlane(u,()=>({st:{...st(),spawn,from:null},roles:roleSet()}));const r=await ask('rank',a);if(my!==advN)return;const O=objs();
    const top=r.map(q=>({...q,w:worth(q,O)})).sort((x,y)=>y.w-x.w).slice(0,3);if(top.length)adv.L.push({u,top});adv.busy[0]++;drawAdv()}
  adv.busy=null;adv.L.sort((a,b)=>b.top[0].w-a.top[0].w);const me=adv.L.find(q=>q.u===S.p);if(me){S.oi=me.top[0].oi;S.force=null;S.role=null;await refresh()}else drawAdv()}
function advBox(){if(!adv)return null;const O=objs(),sp=O[adv.spawn];if(!sp)return null;const b=adv.L[0],me=adv.L.find(q=>q.u===S.p);
  const tgt=(u,q,i)=>el('button',{type:'button',class:'adv-t','aria-pressed':String(u===S.p&&q.oi===S.oi),on:{click:()=>{if(u!==S.p){S.p=u;S.era=S.era;S.role=null}target(q.oi)}}},el('b',{},oname(O[q.oi])),lvEl(q.risk),el('span',{class:'mu'},`${O[q.oi].me?'Gerade da, fährt weiter. ':''}${nf(q.pts)} Punkte im Match`));
  const k=[el('h3',{},`Start: ${oname(sp)}`)];
  if(adv.busy)k.push(el('p',{class:'mu'},`Prüfe Flugzeug ${Math.min(adv.busy[0]+1,adv.busy[1])} von ${adv.busy[1]} …`));
  else if(!b)k.push(el('p',{},'Von hier ist gerade kein Ziel sinnvoll. Nimm ein anderes Startfeld.'));
  else{if(b.u!==S.p&&(!me||b.top[0].w>me.top[0].w*1.12)){const l=asPlane(b.u,()=>{S.fam=b.top[0].f;return loadFor(b.top[0].role,O[b.top[0].oi])});
      k.push(el('div',{class:'best'},el('img',{src:img(b.u),alt:''}),el('div',{},el('span',{class:'mu'},'Bestes Flugzeug aus deiner Garage'),el('b',{},P[b.u].n),el('span',{},`Ziel: ${oname(O[b.top[0].oi])}`),l?el('span',{class:'mu'},l.w.slice(0,2).map(([w,n])=>`${n}× ${W[w].n}`).join(', ')):null),el('button',{class:'btn pri',type:'button',on:{click:()=>{const q=b.top[0];S.p=b.u;S.force=null;S.role=null;S.spawn=adv.spawn;target(q.oi)}}},'Nehmen')))}
    if(me)k.push(el('p',{class:'mu',style:'margin:10px 0 6px'},`Mit ${P[S.p].n} am besten:`),el('div',{class:'advs'},me.top.map((q,i)=>tgt(S.p,q,i))));
    if(!GA.length)k.push(el('p',{class:'mu',style:'margin-top:8px'},'Trag deine Flugzeuge in die ',el('button',{class:'link',type:'button',on:{click:()=>show('garage')}},'Garage'),' ein, dann vergleiche ich sie hier.'))}
  return el('div',{class:'sec adv',id:'adv'},el('button',{class:'x',type:'button','aria-label':'Vorschlag schließen',on:{click:()=>{adv=null;advN++;drawRight()}}},'×'),...k)}
function drawAdv(){const a=$('#adv');if(a){const n=advBox();n?a.replaceWith(n):a.remove()}else if(S.tab==='auftrag')drawRight()}

function drawGarage(){const L=GA.filter(u=>P[u]).sort((a,b)=>P[b].br-P[a].br),fits=u=>P[u].lo_&&D.maps[S.map]&&erasFor(P[u].br).includes(S.era);
  $('#garage').replaceChildren(el('div',{class:'page'},el('h2',{},'Deine Garage'),el('p',{class:'mu'},'Wähle auf der Karte ein eigenes Startfeld, um deine Flugzeuge zu vergleichen. Bei aktiver Live-Verbindung werden geflogene Maschinen automatisch gespeichert.'),
    el('div',{class:'gadd'},el('input',{id:'gq',type:'search',placeholder:'Flugzeug hinzufügen, z. B. F-16C',autocomplete:'off','aria-label':'Flugzeug hinzufügen',on:{input:gsearch}}),el('div',{id:'ghits'})),
    L.length?el('div',{class:'gcards'},L.map(u=>{const p=P[u],s=SC.m.filter(m=>m.p===u).reduce((a,m)=>a+m.pts,0);return el('article',{class:'gcard'},el('img',{src:img(u),alt:''}),el('div',{},el('b',{},p.n),el('span',{class:'mu'},`BR ${brT(p.br)}${s?`, ${nf(s)} Punkte geholt`:''}`)),el('div',{class:'row'},p.br>=23&&p.lo_?el('button',{class:'btn pri',type:'button',on:{click:()=>pick(u)}},'Einsatz planen'):el('span',{class:'mu'},'erst ab BR 8.7'),el('button',{class:'btn',type:'button',on:{click:()=>toggleOwn(u,false)}},'Entfernen')))})):el('p',{class:'empty'},'Noch leer. Such oben ein Flugzeug oder tippe im Forschungsbaum auf das Plus.')))}
function gsearch(){const q=norm($('#gq').value),h=$('#ghits');if(!q){h.replaceChildren();return}h.replaceChildren(...Object.entries(P).filter(([u,p])=>p.br>=23&&!own(u)&&(norm(p.n).includes(q)||norm(p.f).includes(q)||norm(u).includes(q))).sort((a,b)=>a[1].n.length-b[1].n.length).slice(0,8).map(([u,p])=>el('button',{type:'button',on:{click:()=>{toggleOwn(u,true);$('#gq').focus()}}},el('img',{src:img(u),alt:''}),el('span',{},p.n),el('i',{},brT(p.br)))));if(!h.childElementCount)h.append(el('p',{class:'mu',role:'status'},'Keine weiteren passenden Flugzeuge ab BR 8.7.'))}

/* ---------- Punkte und Rang ---------- */
const CAT={radar:['SAM-Radare',100],launcher:['SAM-Werfer',30],ewr:['Frühwarnradare',60],ship:['Schiffe',150],depot:['Depots',80],aa:['Flugabwehr',40],arty:['Artillerie und Raketen',50],tank:['Panzer und Schützenpanzer',25],veh:['Fahrzeuge',15],air:['Flugzeuge',100]};
const RANKS=[[0,'Rekrut'],[250,'Flieger'],[800,'Gefreiter'],[1800,'Unteroffizier'],[3500,'Feldwebel'],[6000,'Leutnant'],[10000,'Oberleutnant'],[16000,'Hauptmann'],[25000,'Major'],[40000,'Oberstleutnant'],[65000,'Oberst'],[100000,'General']];
const rankOf=p=>RANKS.reduce((a,r,i)=>p>=r[0]?i:a,0);
function catOf(k,name){const u=k?.units?.[0]||'';if(u[0]==='#')return'depot';if(/aew/.test(u))return'ewr';if(/sam_radar|_fcs/.test(u))return'radar';if(/sam_launcher|samp_t_launcher|chusam_launcher|buk_m3_launcher/.test(u))return'launcher';if(/carrier|destroyer|cruiser|frigate|mpk|ashville/.test(u))return'ship';if(/mlrs|tbm|coastal/.test(u))return'arty';if(u)return'aa';
  if(/^\d+mm|weapons\/|_(sam|agm|mgm|aam)|\/short/.test(name))return null;return/^(T-|M1|BMP|M2|M3A|Leopard|Marder|ZTZ|ZBD|Strv|Type|Challenger|Leclerc|Object|2S25)/.test(name)?'tank':'veh'}
const nameIn=(s,n)=>n&&s.toLowerCase().includes(n.toLowerCase());
/* eine Zeile des Kampfprotokolls: zaehlt nur, was der eigene Name zerstoert hat */
function scoreMsg(q){const me=live.me;if(!me||!live.names)return;const id=q.id+':'+q.time;if(SC.ids.includes(id))return;const m=String(q.msg||'').replace(/\u200b/g,'').replace(/\t/g,' ');if(!nameIn(m,me))return;
  let cat=null,died=0,hitv=[...live.names.verbs].find(v=>m.includes(' '+v+' '));const sd=[...(live.names.air||[])].find(v=>m.includes(' '+v+' '));
  if(hitv||sd){const v=hitv||sd,i=m.indexOf(' '+v+' '),by=m.slice(0,i),what=m.slice(i+v.length+2).trim();if(nameIn(by,me)){if(hitv)cat=catOf(parse(m),what);else if(/\)$/.test(what))cat='air'}else if(nameIn(what,me))died=1}else return;
  if(!cat&&!died)return;SC.ids.push(id);if(SC.ids.length>1500)SC.ids.splice(0,500);
  let M=SC.m[SC.m.length-1];if(!M||q.time<M.lt-30||Date.now()-M.at>50*60e3){M={id:crypto.randomUUID?.(),at:Date.now(),map:S.map,p:S.p,pts:0,k:{},d:0,lt:0};SC.m.push(M);if(SC.m.length>200)SC.m.shift()}
  M.lt=q.time;M.at=Date.now();M.p=S.p||M.p;M.map=S.map;if(died)M.d++;if(cat){const a=rankOf(SC.pts);M.k[cat]=(M.k[cat]||0)+1;M.pts+=CAT[cat][1];SC.pts+=CAT[cat][1];if(rankOf(SC.pts)>a)live.up=RANKS[rankOf(SC.pts)][1]}gsave();if(S.view==='rank')drawRank()}
function drawRank(){const i=rankOf(SC.pts),n=RANKS[i+1],a=RANKS[i][0],f=n?(SC.pts-a)/(n[0]-a):1,K={},PL={};let d=0;SC.m.forEach(m=>{d+=m.d;PL[m.p]=(PL[m.p]||0)+m.pts;for(const c in m.k)K[c]=(K[c]||0)+m.k[c]});
  const row=(l,v,s)=>el('li',{},el('span',{},l),el('b',{},v),s?el('span',{class:'mu'},s):null);
  $('#rank').replaceChildren(el('div',{class:'page'},el('div',{class:'rkhead'},el('div',{class:'chev','aria-hidden':'true',html:`<svg viewBox="0 0 64 72">${Array.from({length:Math.min(4,1+i%4)},(_,j)=>`<path d="M8 ${50-j*12}l24-14 24 14v8L32 ${44-j*12}L8 ${58-j*12}z" fill="${['#c98f5a','#cfd8de','#ffc53d'][Math.floor(i/4)]}"/>`).join('')}</svg>`}),el('div',{},el('span',{class:'mu'},'Dein Rang'),el('h2',{},RANKS[i][1]),el('p',{},`${nf(SC.pts)} Punkte`+(n?`, noch ${nf(n[0]-SC.pts)} bis ${n[1]}`:'')),el('div',{class:'prog'},el('i',{style:`width:${Math.round(f*100)}%`})))),
    el('p',{class:'mu'},live.me?`Gezählt wird, was das Kampfprotokoll für „${live.me}“ meldet, solange Live verbunden ist. Es sind eigene Punkte dieser Seite, nicht die aus dem Spiel.`:'Verbinde Live und trag dort deinen Spielernamen ein. Dann zählt die Seite deine Treffer von selbst.'),
    SC.m.length?el('div',{class:'cols'},el('section',{},el('h3',{},'Zerstört'),el('ul',{class:'stat'},Object.keys(CAT).filter(c=>K[c]).map(c=>row(CAT[c][0],nf(K[c]),`${nf(K[c]*CAT[c][1])} Punkte`)),row('Abgeschossen worden',nf(d)))),
      el('section',{},el('h3',{},'Beste Flugzeuge'),el('ul',{class:'stat'},Object.entries(PL).filter(([u])=>P[u]).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([u,v])=>row(P[u].n,nf(v))))),
      el('section',{},el('h3',{},'Beste Gefechte'),el('ul',{class:'stat'},[...SC.m].sort((a,b)=>b.pts-a.pts).slice(0,8).map(m=>row(`${D.maps[m.map]?.n||''}, ${new Date(m.at).toLocaleDateString('de-DE')}`,nf(m.pts),P[m.p]?.n))))):null,
    el('h3',{style:'margin-top:26px'},'Alle Ränge'),el('ol',{class:'ladder'},RANKS.map((r,j)=>el('li',{'aria-current':j===i?'step':null,class:j<=i?'got':''},el('b',{},r[1]),el('span',{class:'mu'},nf(r[0]))))),
    SC.m.length?el('button',{class:'link',type:'button',style:'margin-top:20px',on:{click:()=>{if(confirm('Alle Punkte und Gefechte auf diesem Gerät löschen?')){SC={pts:0,ids:[],m:[]};dispatchEvent(new Event('nefp:reset'));gsave();drawRank()}}}},'Punkte zurücksetzen'):null));dispatchEvent(new Event('nefp:rank'))}
