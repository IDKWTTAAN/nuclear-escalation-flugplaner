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
  const action=stored?_t('aus der Garage entfernen',"remove from garage"):_t('zur Garage hinzufügen',"add to garage");
  button.title=button.ariaLabel=P[u].n+' '+action;
  button.setAttribute('aria-pressed',String(stored));
  button.textContent=button.classList.contains('gplus')?(stored?'✓':'+'):
    (stored?_t('✓ In deiner Garage',"✓ In your garage"):_t('+ Zur Garage hinzufügen',"+ Add to garage"));
}
function garageButton(u,style){
  if(P[u]?.nk)return el('p',{class:'mu'},_t('Nuke-Flugzeug aus dem Gefecht, automatisch erkannt.','Nuke aircraft from the match, detected automatically.'));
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
  const tgt=(u,q,i)=>el('button',{type:'button',class:'adv-t','aria-pressed':String(u===S.p&&q.oi===S.oi),on:{click:()=>{if(u!==S.p){S.p=u;S.era=S.era;S.role=null}target(q.oi)}}},el('b',{},oname(O[q.oi])),lvEl(q.risk),el('span',{class:'mu'},_t(`${O[q.oi].me?'Gerade da, fährt weiter. ':''}${nf(q.pts)} Punkte im Match`,`${O[q.oi].me?"There now, keeps moving. ":''}${nf(q.pts)} points in the match`)));
  const k=[el('h3',{},`Start: ${oname(sp)}`)];
  if(adv.busy)k.push(el('p',{class:'mu'},_t(`Prüfe Flugzeug ${Math.min(adv.busy[0]+1,adv.busy[1])} von ${adv.busy[1]} …`,`Checking aircraft ${Math.min(adv.busy[0]+1,adv.busy[1])} of ${adv.busy[1]} …`)));
  else if(!b)k.push(el('p',{},_t('Von hier ist gerade kein Ziel sinnvoll. Nimm ein anderes Startfeld.',"No target makes sense from here right now. Take another start field.")));
  else{if(b.u!==S.p&&(!me||b.top[0].w>me.top[0].w*1.12)){const l=asPlane(b.u,()=>{S.fam=b.top[0].f;return loadFor(b.top[0].role,O[b.top[0].oi])});
      k.push(el('div',{class:'best'},el('img',{src:img(b.u),alt:''}),el('div',{},el('span',{class:'mu'},_t('Bestes Flugzeug aus deiner Garage',"Best aircraft from your garage")),el('b',{},P[b.u].n),el('span',{},_t(`Ziel: ${oname(O[b.top[0].oi])}`,`Target: ${oname(O[b.top[0].oi])}`)),l?el('span',{class:'mu'},l.w.slice(0,2).map(([w,n])=>`${n}× ${W[w].n}`).join(', ')):null),el('button',{class:'btn pri',type:'button',on:{click:()=>{const q=b.top[0];S.p=b.u;S.force=null;S.role=null;S.spawn=adv.spawn;target(q.oi)}}},_t('Nehmen',"Take it"))))}
    if(me)k.push(el('p',{class:'mu',style:'margin:10px 0 6px'},_t(`Mit ${P[S.p].n} am besten:`,`Best with ${P[S.p].n}:`)),el('div',{class:'advs'},me.top.map((q,i)=>tgt(S.p,q,i))));
    if(!GA.length)k.push(el('p',{class:'mu',style:'margin-top:8px'},_t('Trag deine Flugzeuge in die ',"Add your aircraft to the "),el('button',{class:'link',type:'button',on:{click:()=>show('garage')}},'Garage'),_t(' ein, dann vergleiche ich sie hier.'," and they will be compared here.")))}
  return el('div',{class:'sec adv',id:'adv'},el('button',{class:'x',type:'button','aria-label':_t('Vorschlag schließen',"Close suggestion"),on:{click:()=>{adv=null;advN++;drawRight()}}},'×'),...k)}
function drawAdv(){const a=$('#adv');if(a){const n=advBox();n?a.replaceWith(n):a.remove()}else if(S.tab==='auftrag')drawRight()}

/* ---------- Garage: 3D-Halle oder Liste ---------- */
const HG={api:null,want:null,sel:null,no3d:false,list:false};try{HG.list=localStorage.getItem('nefp-glist')==='1'}catch(e){}
/* Wer die Garage verlaesst, bekommt nach 40 s allen Speicher der Halle zurueck, bei laufendem Gefecht sofort. Beim naechsten Oeffnen kommt alles aus dem Browserspeicher */
HG.end=()=>{if(S.view==='garage'||!HG.api)return;const a=HG.api;HG.api=null;HG.wait=null;a.free();$('#garage .hall')?.remove()};
HG.idle=v=>{clearTimeout(HG.t);if(v!=='garage'&&HG.api)HG.t=setTimeout(HG.end,live.on&&live.map?500:4e4)};
addEventListener('nefp:slow3d',()=>{const H=$('#garage .hall');if(!H||HG.told)return;HG.told=1;H.append(slowNote())});
addEventListener('nefp:no3d',()=>{HG.no3d=true;HG.api=null;if(S.view==='garage')drawGarage()});
const natOf=u=>(HG.nat||=Object.fromEntries(M.nations.flatMap(n=>n.cols.flat().flatMap(i=>i.u.map(q=>[q,n.id])))))[u];
const gsorted=()=>GA.filter(u=>P[u]).sort((a,b)=>P[b].br-P[a].br);
const gpts=u=>SC.m.filter(m=>m.p===u).reduce((a,m)=>a+m.pts,0);
const gadder=()=>el('div',{class:'gadd'},el('input',{id:'gq',type:'search',placeholder:_t('Flugzeug hinzufügen, z. B. F-16C',"Add aircraft, e.g. F-16C"),autocomplete:'off','aria-label':_t('Flugzeug hinzufügen',"Add aircraft"),on:{input:gsearch}}),el('div',{id:'ghits'}));
const gswitch=()=>HG.no3d?null:el('div',{class:'seg gsw',role:'group','aria-label':_t('Ansicht',"View")},[[_t('Halle',"Hangar"),false],[_t('Liste',"List"),true]].map(([t,v])=>el('button',{type:'button','aria-pressed':String(HG.list===v),on:{click:()=>{HG.list=v;try{localStorage.setItem('nefp-glist',v?'1':'0')}catch(e){}drawGarage()}}},t)));
function drawGarage(){const L=gsorted(),G=$('#garage');G.classList.toggle('is3d',!HG.list&&!HG.no3d);if(HG.list||HG.no3d)return drawGList(L,G);drawHall(L,G)}
function drawGList(L,G){if(HG.api){const q=HG.api;HG.api=null;HG.wait=null;q.free()}
  G.replaceChildren(el('div',{class:'page'},el('div',{class:'ghead'},el('h2',{},_t('Deine Garage',"Your garage")),gswitch()),HG.no3d?el('p',{class:'mu'},_t('Die 3D-Halle läuft in diesem Browser nicht, darum siehst du die Liste.',"The 3D hangar does not run in this browser, so you see the list.")):null,el('p',{class:'mu'},_t('Wähle auf der Karte ein eigenes Startfeld, um deine Flugzeuge zu vergleichen. Bei aktiver Live-Verbindung werden geflogene Maschinen automatisch gespeichert.',"Pick one of your start fields on the map to compare your aircraft. While live is connected, aircraft you fly are added automatically.")),
    gadder(),
    L.length?el('div',{class:'gcards'},L.map(u=>{const p=P[u],s=gpts(u);return el('article',{class:'gcard'},el('img',{src:img(u),alt:''}),el('div',{},el('b',{},p.n),el('span',{class:'mu'},`${NAT[natOf(u)]||''}, BR ${brT(p.br)}${s?_t(`, ${nf(s)} Punkte geholt`,`, ${nf(s)} points earned`):''}`)),el('div',{class:'row'},p.br>=23&&p.lo_?el('button',{class:'btn pri',type:'button',on:{click:()=>pick(u)}},_t('Einsatz planen',"Plan mission")):el('span',{class:'mu'},_t('erst ab BR 8.7',"from BR 8.7 only")),el('button',{class:'btn',type:'button',on:{click:()=>toggleOwn(u,false)}},_t('Entfernen',"Remove"))))})):el('p',{class:'empty'},_t('Noch leer. Such oben ein Flugzeug oder tippe im Forschungsbaum auf das Plus.',"Still empty. Search for an aircraft above or tap the plus in the tech tree."))))}
/* Ohne Grafikkarte rechnet der Prozessor jedes Bild, das ruckelt immer */
const softNote=()=>{const n=el('div',{class:'fell hsoft',role:'status'},el('b',{},_t('Dein Browser nutzt die Grafikkarte nicht','Your browser is not using the graphics card')),el('p',{class:'mu'},_t('Darum ruckelt die Halle. Schalte in den Browser-Einstellungen unter System die Hardwarebeschleunigung ein und starte den Browser neu, oder nimm die Liste.','That is why the hangar stutters. Turn on hardware acceleration in the browser settings under System and restart the browser, or use the list.')),el('button',{type:'button',class:'btn',on:{click:()=>n.remove()}},_t('Verstanden','Got it')));return n};
/* auch in der kleinsten Stufe zu langsam */
const slowNote=()=>{const n=el('div',{class:'fell hsoft',role:'status'},el('b',{},_t('Die Halle läuft hier nur langsam','The hangar runs slowly here')),el('p',{class:'mu'},live.on&&live.map?_t('War Thunder lastet die Grafikkarte gerade aus. Nach dem Gefecht läuft die Halle flüssiger, die Liste geht immer.','War Thunder is using the graphics card right now. The hangar runs smoother after the match, the list always works.'):_t(`Der Browser rechnet mit: ${gpuName()}. Hast du eine stärkere Karte, stell in Windows unter System, Bildschirm, Grafik den Browser auf „Hohe Leistung“.`,`The browser is using: ${gpuName()}. If you have a stronger card, set the browser to “High performance” in Windows under System, Display, Graphics.`)),el('button',{type:'button',class:'btn',on:{click:()=>n.remove()}},_t('Verstanden','Got it')));return n};
const gpuName=()=>{const g=HG.api?.gpu||'?',m=g.match(/^ANGLE \([^,]*, ([^,(]*?)(?: \(|,| Direct3D|$)/);return(m?m[1]:g).slice(0,60)};
function drawHall(L,G){if(!HG.api)twEnd();let H=G.querySelector('.hall');
  if(!H){H=el('div',{class:'hall'},el('canvas',{class:'hcv',tabindex:'0','aria-label':_t('3D-Halle mit deinen Flugzeugen. Pfeiltasten wechseln das Flugzeug.',"3D hangar with your aircraft. Arrow keys switch aircraft.")}),el('div',{class:'hload',role:'status'},_t('Halle wird geöffnet …',"Opening the hangar …")),
      el('div',{class:'htop'},el('div',{class:'ghead'},el('h2',{},_t('Deine Garage',"Your garage")),gswitch()),gadder()),el('aside',{class:'hcard',hidden:true}),el('div',{class:'hempty',hidden:true},el('b',{},_t('Die Halle ist noch leer',"The hangar is still empty")),el('span',{},_t('Such oben ein Flugzeug oder tippe im Forschungsbaum auf das Plus.',"Search for an aircraft above or tap the plus in the tech tree."))),
      el('div',{class:'hbot'},el('button',{type:'button',class:'btn hall-all',on:{click:()=>HG.api?.over()}},_t('Ganze Halle',"Whole hangar")),el('div',{class:'hstrip',role:'group','aria-label':_t('Flugzeuge in der Garage',"Aircraft in the garage")})));
    G.replaceChildren(H);HG.api=null;HG.wait=null;
    H.querySelector('.hcv').addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();HG.api?.step(d)}else if(e.key==='Escape')HG.api?.over()})}
  if(!L.includes(HG.sel)&&HG.sel!==false)HG.sel=L.includes(S.p)?S.p:L[0]||null;
  H.querySelector('.hempty').hidden=!!L.length;H.querySelector('.hbot').hidden=!L.length;
  const st=H.querySelector('.hstrip'),x=st.scrollLeft;st.replaceChildren(...L.map(u=>el('button',{type:'button','data-u':u,'aria-pressed':String(u===HG.sel),title:P[u].n,on:{click:()=>HG.api?HG.api.select(u):hpick(u)}},el('img',{src:img(u),alt:''}),el('span',{},P[u].n),el('i',{},brT(P[u].br)))));st.scrollLeft=x;hcard();
  if(HG.api){HG.api.set(L,HG.sel||undefined);return}
  HG.wait||=(async()=>{try{const[m,r]=await Promise.all([import('./hangar.js'+VER),fetch('data/shapes.json'+VER)]);const dims=await r.json();if(!H.isConnected)return;HG.api=m.hangar(H.querySelector('.hcv'),{planes:P,dims,nation:natOf,onPick:hpick,playing:()=>!!(live.on&&live.map)});HG.gpu=HG.api.gpu;if(HG.api.soft)HG.slow=1;HG.api.set(gsorted(),HG.sel||undefined);H.querySelector('.hload').hidden=true;hcard();if(HG.slow&&!HG.told){HG.told=1;H.append(softNote())}if(S.view!=='garage')HG.idle(S.view)}catch(e){console.error(e);HG.no3d=true;if(S.view==='garage')drawGarage()}})()}
function hpick(u){HG.sel=u||false;for(const b of $$('.hstrip button')){const on=b.dataset.u===u;b.setAttribute('aria-pressed',String(on));if(on)b.scrollIntoView({block:'nearest',inline:'nearest'})}hcard()}
/* Karte zum gewaehlten Flugzeug */
function hcard(){const c=$('.hcard'),u=HG.sel;if(!c)return;c.hidden=!u||!P[u];if(c.hidden)return;const p=P[u],s=gpts(u),n=natOf(u);
  const best=p.lo_?asPlane(u,()=>['sead','depot','air'].map(r=>{const l=loadFor(r);return l?.w?.length?[r,l.w[0]]:null}).filter(Boolean)):[];
  c.replaceChildren(el('div',{class:'hname'},el('img',{src:`img/flags/${n}.svg`,alt:NAT[n]||''}),el('h3',{},p.n)),el('p',{class:'mu'},[_t(p.c,{'Jäger':'Fighter','Jagdbomber':'Strike aircraft','Bomber':'Bomber'}[p.c]||p.c),p.f!==p.n?p.f:null].filter(Boolean).join(', ')),
    el('dl',{class:'facts'},el('dt',{},'Battle Rating'),el('dd',{class:'hbr'},brT(p.br)),p.v0?el('dt',{},_t('Tempo im Tiefflug',"Speed at low level")):null,p.v0?el('dd',{},_t(`etwa ${nf(p.v0)} km/h`,`about ${nf(p.v0)} km/h`)):null,s?el('dt',{},_t('Punkte geholt',"Points earned")):null,s?el('dd',{},nf(s)):null,
      ...best.flatMap(([r,[w,k]])=>[el('dt',{},{sead:_t('Gegen SAMs',"Against SAMs"),depot:_t('Gegen Depots',"Against depots"),air:_t('Luftkampf',"Air combat")}[r]),el('dd',{},`${k}× ${W[w].n}`)])),
    ...(HG.api?.near(u)?[el('p',{class:'mu',style:'font-size:.85em'},_t('3D-Modell einer eng verwandten Version.',"3D model of a closely related version."))]:[]),
    el('div',{class:'row'},p.br>=23&&p.lo_?el('button',{class:'btn pri',type:'button',on:{click:()=>pick(u)}},_t('Einsatz planen',"Plan mission")):el('span',{class:'mu'},_t('erst ab BR 8.7',"from BR 8.7 only")),el('button',{class:'btn',type:'button',on:{click:()=>toggleOwn(u,false)}},_t('Entfernen',"Remove"))))}
function gsearch(){const q=norm($('#gq').value),h=$('#ghits');if(!q){h.replaceChildren();return}h.replaceChildren(...Object.entries(P).filter(([u,p])=>p.br>=23&&!own(u)&&(norm(p.n).includes(q)||norm(p.f).includes(q)||norm(u).includes(q))).sort((a,b)=>a[1].n.length-b[1].n.length).slice(0,8).map(([u,p])=>el('button',{type:'button',on:{click:()=>{HG.sel=u;toggleOwn(u,true);const q=$('#gq');q.value='';gsearch();q.focus()}}},el('img',{src:img(u),alt:''}),el('span',{},p.n),el('i',{},brT(p.br)))));if(!h.childElementCount)h.append(el('p',{class:'mu',role:'status'},_t('Keine weiteren passenden Flugzeuge ab BR 8.7.',"No more matching aircraft from BR 8.7.")))}

/* ---------- Punkte und Rang ---------- */
const CAT={radar:[_t('SAM-Radare',"SAM radars"),100],launcher:[_t('SAM-Werfer',"SAM launchers"),30],ewr:[_t('Frühwarnradare',"Early warning radars"),60],ship:[_t('Schiffe',"Ships"),150],depot:['Depots',80],aa:[_t('Flugabwehr',"Air defence"),40],arty:[_t('Artillerie und Raketen',"Artillery and missiles"),50],tank:[_t('Panzer und Schützenpanzer',"Tanks and IFVs"),25],veh:[_t('Fahrzeuge',"Vehicles"),15],air:[_t('Flugzeuge',"Aircraft"),100]};
const RANKS=[[0,_t('Rekrut',"Recruit")],[250,_t('Flieger',"Airman")],[800,_t('Gefreiter',"Airman First Class")],[1800,_t('Unteroffizier',"Sergeant")],[3500,_t('Feldwebel',"Master Sergeant")],[6000,_t('Leutnant',"Second Lieutenant")],[10000,_t('Oberleutnant',"First Lieutenant")],[16000,_t('Hauptmann',"Captain")],[25000,'Major'],[40000,_t('Oberstleutnant',"Lieutenant Colonel")],[65000,_t('Oberst',"Colonel")],[100000,'General']];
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
  $('#rank').replaceChildren(el('div',{class:'page'},el('div',{class:'rkhead'},el('div',{class:'chev','aria-hidden':'true',html:`<svg viewBox="0 0 64 72">${Array.from({length:Math.min(4,1+i%4)},(_,j)=>`<path d="M8 ${50-j*12}l24-14 24 14v8L32 ${44-j*12}L8 ${58-j*12}z" fill="${['#c98f5a','#cfd8de','#ffc53d'][Math.floor(i/4)]}"/>`).join('')}</svg>`}),el('div',{},el('span',{class:'mu'},_t('Dein Rang',"Your rank")),el('h2',{},RANKS[i][1]),el('p',{},_t(`${nf(SC.pts)} Punkte`,`${nf(SC.pts)} points`)+(n?_t(`, noch ${nf(n[0]-SC.pts)} bis ${n[1]}`,`, ${nf(n[0]-SC.pts)} to go until ${n[1]}`):'')),el('div',{class:'prog'},el('i',{style:`width:${Math.round(f*100)}%`})))),
    el('p',{class:'mu'},live.me?_t(`Gezählt wird, was das Kampfprotokoll für „${live.me}“ meldet, solange Live verbunden ist. Es sind eigene Punkte dieser Seite, nicht die aus dem Spiel.`,`Counts what the battle log reports for “${live.me}” while live is connected. These are this site's own points, not the ones from the game.`):_t('Verbinde Live und trag dort deinen Spielernamen ein. Dann zählt die Seite deine Treffer von selbst.',"Connect live and enter your player name there. The site then counts your hits on its own.")),
    SC.m.length?el('div',{class:'cols'},el('section',{},el('h3',{},_t('Zerstört',"Destroyed")),el('ul',{class:'stat'},Object.keys(CAT).filter(c=>K[c]).map(c=>row(CAT[c][0],nf(K[c]),_t(`${nf(K[c]*CAT[c][1])} Punkte`,`${nf(K[c]*CAT[c][1])} points`))),row(_t('Abgeschossen worden',"Shot down"),nf(d)))),
      el('section',{},el('h3',{},_t('Beste Flugzeuge',"Best aircraft")),el('ul',{class:'stat'},Object.entries(PL).filter(([u])=>P[u]).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([u,v])=>row(P[u].n,nf(v))))),
      el('section',{},el('h3',{},_t('Beste Gefechte',"Best matches")),el('ul',{class:'stat'},[...SC.m].sort((a,b)=>b.pts-a.pts).slice(0,8).map(m=>row(`${D.maps[m.map]?.n||''}, ${new Date(m.at).toLocaleDateString(_t('de-DE',"en-GB"))}`,nf(m.pts),P[m.p]?.n))))):null,
    el('h3',{style:'margin-top:26px'},_t('Alle Ränge',"All ranks")),el('ol',{class:'ladder'},RANKS.map((r,j)=>el('li',{'aria-current':j===i?'step':null,class:j<=i?'got':''},el('b',{},r[1]),el('span',{class:'mu'},nf(r[0]))))),
    SC.m.length?el('button',{class:'link',type:'button',style:'margin-top:20px',on:{click:()=>{if(confirm(_t('Alle Punkte und Gefechte auf diesem Gerät löschen?',"Delete all points and matches on this device?"))){SC={pts:0,ids:[],m:[]};dispatchEvent(new Event('nefp:reset'));gsave();drawRank()}}}},_t('Punkte zurücksetzen',"Reset points")):null));dispatchEvent(new Event('nefp:rank'))}
