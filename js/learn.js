'use strict';
/* Lernen aus Abschuessen. Je Karte und Seite merkt sich die Seite, wo es dich erwischt hat und von wem, dazu Flugabwehr, die in mehreren
   Gefechten am selben Fleck stand. Beides zaehlt fuer Routen, Zonen, Warnungen und Ziele, in jeder Spielphase. Alles bleibt in diesem Browser.
   Abschuss: {x,z,c,by,sx,sz,n,at}  c: sam, air (Jaeger), me (von Hand), ? (unbekannt)   sx,sz: Ort der Stellung, die geschossen hat
   Stellung: {x,z,c:'spot',n,at,m}  n: Zahl der Gefechte, m: letztes Gefecht */
const learnKey=()=>[S.map,S.side].join('|');
let LRN={};
try{LRN=JSON.parse(localStorage.getItem('nefp-learn')||'{}');
  for(const [k,L] of Object.entries(JSON.parse(localStorage.getItem('nefp-kills')||'{}'))){const q=LRN[k.split('|').slice(0,2).join('|')]||=[];for(const p of L)q.push({x:p[0],z:p[1],c:'me',n:1,at:Date.now()})}localStorage.removeItem('nefp-kills')}catch(e){}
const learnSave=()=>{for(const k in LRN)if(!LRN[k].length)delete LRN[k];try{localStorage.setItem('nefp-learn',JSON.stringify(LRN))}catch(e){}};
const learned=()=>LRN[learnKey()]||[],deaths=()=>learned().filter(p=>p.c!=='spot');
/* Staerke: mit jedem weiteren Abschuss mehr, nach sechs Wochen halb. Ist die schuldige Stellung zerstoert, zaehlt der Abschuss gerade nicht */
function learnW(p){const age=(Date.now()-p.at)/864e5,old=age>42?.5:1;
  if(p.c==='spot'){if(S.spots.some(o=>o.live&&Math.hypot(o.x-p.x,o.z-p.z)<2500))return 0;const hit=deaths().some(d=>Math.hypot(d.x-p.x,d.z-p.z)<9000);return p.n>=2||hit?.7*old:0}
  if(p.sx!=null&&objs().some((o,i)=>S.dead.includes(i)&&Math.hypot(o.x-p.sx,o.z-p.sz)<1500))return 0;
  return Math.min(2.5,1+.6*(p.n-1))*old*(p.c==='air'?.45:1)}
const learnPts=()=>learned().map(p=>[p.x,p.z,+learnW(p).toFixed(2)]).filter(p=>p[2]>0);
function learnAdd(p,r=3500){const L=LRN[learnKey()]||=[],q=L.find(a=>(a.c==='spot')===(p.c==='spot')&&Math.hypot(a.x-p.x,a.z-p.z)<r&&(!a.by||!p.by||a.by===p.by));
  if(q){q.x=Math.round((q.x*q.n+p.x)/(q.n+1));q.z=Math.round((q.z*q.n+p.z)/(q.n+1));q.n++;q.at=p.at;if(p.c!=='?')q.c=p.c;for(const k of['by','sx','sz','m'])if(p[k]!=null)q[k]=p[k];learnSave();return q}
  L.push({n:1,...p,x:Math.round(p.x),z:Math.round(p.z)});if(L.length>80)L.splice(0,L.length-80);learnSave();return L[L.length-1]}
function learnDel(p){const L=learned(),i=L.indexOf(p);if(i>=0)L.splice(i,1);learnSave();if(live.fell?.p===p)live.fell=null;refresh(1)}

/* ---------- Tod im Live-Betrieb ---------- */
/* Das Kampfprotokoll nennt den Schuetzen: '"I-HAWK" launcher shot down Name (F-16C)'. Kommt nichts, war es ein Absturz oder ein Abbruch */
function fell(L){if(live.map!==S.map||!S.p||Date.now()-(L.since||0)<15e3)return;const now=Date.now(),t=cfg().team;
  if((live.tas0||0)<350&&objs().some(o=>o.t===t&&(o.k==='airfield'||o.k==='main')&&Math.hypot(o.x-L.x,o.z-L.z)<4000))return;
  const f=live.fell={x:L.x,z:L.z,t:now,p:null,ask:0,key:learnKey(),low:L.low,h:L.h};setTimeout(()=>judge(f,0),2500)}
function killer(f){const me=live.me,N=P[live.type],pl=N?[N.n,N.n0].filter(Boolean):[];
  for(const q of live.raw.slice().reverse()){if(!q.at||q.at<f.t-9000)break;const m=String(q.msg||'').replace(/\u200b/g,'').replace(/\t/g,' ').trim();if(q.id<=(live.fellId||0))continue;
    /* Opfer steht am Ende: Name (Flugzeug) */
    const v=m.match(/^(.*?)([^()]*) \(([^()]*)\)\.?$/);if(!v)continue;const plane=v[3].replace(/^[^\w]+/,''),mine=me?m.lastIndexOf(me)>0&&m.lastIndexOf(me)>m.length-me.length-v[3].length-8:pl.includes(plane);if(!mine)continue;
    const nm=live.nk.find(n=>m.startsWith(n));live.fellId=q.id;if(nm)return{c:'sam',by:nm,units:live.names.names[nm]};if(/\([^()]*\).*\([^()]*\)\.?$/.test(m)){const a=m.match(/\(([^()]*)\)/);return{c:'air',by:a?a[1].replace(/^[^\w]+/,''):null}}}
  return null}
function judge(f,n){if(live.fell!==f||!live.on)return;const k=killer(f);
  if(!k&&n<3)return setTimeout(()=>judge(f,n+1),1500);
  if(live.o.length<3){live.fell=null;return} // Gefecht verlassen
  if(!k){f.ask=1;liveSig='';liveBox();return}
  let s=null;if(k.c==='sam'){const O=objs(),t=cfg().team;
    s=O.map((o,i)=>({o,i,d:Math.hypot(o.x-f.x,o.z-f.z)})).filter(a=>a.o.t!==t&&!a.o.me&&unitsAt(a.o).some(([u])=>k.units.includes(u))).sort((a,b)=>a.d-b.d)[0];
    const R=s?Math.max(4000,...weaponsOf(s.o).map(w=>w.r)):0;if(s&&s.d>R*1.2)s=null;
    /* Stand sie als zerstoert auf der Karte, war das falsch oder sie ist wieder da */
    if(s&&S.dead.includes(s.i)&&!live.dead[s.i]?.af)revive(s.i,0);if(s)rcFell(s.i,f)}
  remember(f,{c:k.c,by:s?oname(s.o):k.by,sx:s?Math.round(s.o.x):null,sz:s?Math.round(s.o.z):null})}
function remember(f,q){flOwnLost(f,f.low);f.p=learnAdd({x:f.x,z:f.z,at:Date.now(),...q});f.ask=0;liveSig='';refresh(1);liveBox()}
const learnTxt=p=>{const w=p.by?' '+_t('durch','by')+' '+p.by:p.c==='air'?' '+_t('durch einen Jäger','by a fighter'):'';return p.c==='spot'?_t(`Flugabwehr stand hier in ${p.n} Gefecht${p.n>1?'en':''}`,`Air defence stood here in ${p.n} match${p.n>1?'es':''}`):_t(`${p.n>1?p.n+'× abgeschossen':'Abgeschossen'}${w}`,`Shot down${p.n>1?' '+p.n+'×':''}${w}`)};
/* Hinweis nach dem Tod */
function fellBox(){const f=live.fell;if(!f||f.key!==learnKey()||Date.now()-f.t>12*60e3)return null;
  if(f.ask)return el('div',{class:'fell',role:'status'},el('b',{},_t('Hat dich hier jemand abgeschossen?','Did someone shoot you down here?')),el('p',{class:'mu'},_t('Im Kampfprotokoll steht nichts dazu.','The battle log does not say.')),el('div',{class:'seg'},el('button',{type:'button',on:{click:()=>remember(f,{c:'?'})}},_t('Ja, Stelle meiden','Yes, avoid this spot')),el('button',{type:'button',on:{click:()=>{live.fell=null;liveSig='';refresh(1);liveBox()}}},_t('Nein','No'))));
  if(!f.p)return null;return el('div',{class:'fell',role:'status'},el('b',{},_t('Gemerkt: ','Learned: ')+learnTxt(f.p)),el('p',{class:'mu'},_t('Neue Routen machen einen Bogen um diese Stelle.','New routes steer clear of this spot.')),el('button',{type:'button',class:'lnk',on:{click:()=>learnDel(f.p)}},_t('Vergessen','Forget')))}
/* Liste unter Ziele */
function learnBox(){const L=learned().filter(p=>p.c!=='spot'||learnW(p)>0).sort((a,b)=>b.at-a.at);return el('div',{class:'sec','data-t':'ziele'},el('h3',{},_t('Aus Abschüssen gelernt','Learned from being shot down')),el('p',{class:'mu'},_t('Solange Live verbunden ist, merkt sich die Seite selbst, wo du abgeschossen wurdest. Routen und Zonen meiden die Stelle dann, auch im nächsten Gefecht.','While live is connected, the site remembers on its own where you were shot down. Routes and zones then avoid the spot, in the next match too.')),
  L.length?el('ul',{class:'tl kl'},L.slice(0,12).map(p=>el('li',{},el('span',{},learnTxt(p),learnW(p)?'':' '+_t('(zählt nicht, Stellung ist zerstört)','(ignored, site is destroyed)')),el('button',{type:'button',class:'x','aria-label':_t('Vergessen','Forget'),on:{click:()=>learnDel(p)}},'×')))):null,
  el('div',{class:'seg',style:'margin-top:10px'},el('button',{type:'button','aria-pressed':String(pinMode),on:{click:()=>{setPin(!pinMode);if(pinMode)tab('map')}}},_t('Abschuss eintragen',"Mark where I was shot down")),L.length>1?el('button',{type:'button',on:{click:()=>{if(confirm(_t('Alles für diese Karte vergessen?','Forget everything for this map?'))){delete LRN[learnKey()];learnSave();refresh(1)}}}},_t('Alle vergessen','Forget all')):null))}

/* ---------- Flugabwehr, die immer am selben Fleck steht ---------- */
const still=[];
function learnSpots(){if(!live.map||live.map!==S.map||!loaded[S.map])return;const now=Date.now(),t=cfg().team,B=D.maps[S.map].v[cfg().variant];
  for(const q of live.o){if(!q.foe||q.type!=='ground_model'||!/^(SAM|SPAA|AirDefence)$/i.test(q.icon))continue;
    if(B.some(o=>o.t!==t&&(o.p||[[o.x,o.z]]).some(p=>Math.hypot(p[0]-q.x,p[1]-q.z)<2500)))continue;
    let s=still.find(s=>Math.hypot(s.x-q.x,s.z-q.z)<250);if(!s){still.push(s={x:q.x,z:q.z,t:now,done:0});continue}s.l=now;
    if(!s.done&&now-s.t>75e3){s.done=1;const mid=live.mid||=now,L=learned(),old=L.find(p=>p.c==='spot'&&Math.hypot(p.x-q.x,p.z-q.z)<1500);if(!old||old.m!==mid)learnAdd({x:q.x,z:q.z,c:'spot',at:now,m:mid},1500)}}
  if(still.length>400)still.splice(0,200)}
