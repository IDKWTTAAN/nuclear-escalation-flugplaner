'use strict';
/* Lernen aus allen Fluegen: dem eigenen, denen der Mitspieler und denen der sichtbaren Gegner.
   Gezaehlt wird in einem Raster von 48x48 Feldern je Karte und Startseite, nie eine einzelne Spur, kein Name, keine Uhrzeit.
   Feld: 0 eigener Tiefflug, 1 eigener Flug hoeher, 2 Verlust tief, 3 Verlust hoeher, 4 Mitspieler, 5 Verlust Mitspieler, 6 Gegner, 7/8 Richtung Gegner, 9/10 Richtung Mitspieler (Summe aus sin/cos)
   Der Rechner macht daraus Gefahr und Jaegerwege (engine.js, flown). Wer zustimmt, gibt seine Zaehlung an alle weiter (/api/flights) */
const FN=48,FK=11,FL={d:{},q:{},m:{},qm:{},share:null,up:/\.github\.io$/.test(location.hostname)?0:null,net:{},tr:[],ver:0,id:'',at:0,used:0,cnt:{}};
try{const s=JSON.parse(localStorage.getItem('nefp-flights')||'{}');for(const k of['d','q','m','qm','share'])if(s[k]!=null)FL[k]=s[k]}catch(e){}
let flDirty=0;const flSave=()=>{if(!flDirty)return;flDirty=0;try{localStorage.setItem('nefp-flights',JSON.stringify({d:FL.d,q:FL.q,m:FL.m,qm:FL.qm,share:FL.share}))}catch(e){}};
addEventListener('pagehide',flSave);setInterval(flSave,20e3);
const flCell=(x,z)=>{const h=D.maps[S.map].half,f=v=>Math.max(0,Math.min(FN-1,Math.floor((v+h)/(2*h)*FN)));return f(z)*FN+f(x)};
function flAdd(c,L){const k=learnKey();for(const s of[FL.d,FL.q]){const a=(s[k]||={})[c]||=Array(FK).fill(0);for(const [i,v] of L)a[i]=+(a[i]+v).toFixed(2)}flDirty=1}

/* ---------- Mitschreiben ---------- */
/* Die Spielkarte nennt keine Kennungen. Ein Symbol gehoert zu der Spur, deren Weiterflug am besten passt */
function flightsIn(){if(!live.map||live.map!==S.map||live.ask||!loaded[S.map]||!S.p)return;const now=Date.now(),k=learnKey();if(FL.key!==k||FL.mid!==live.mid){FL.key=k;FL.mid=live.mid;FL.tr=[];FL.own=null;FL.cm=0}
  const A=live.o.filter(q=>q.type==='aircraft'&&!q.me),T=FL.tr,pair=[];
  A.forEach((q,i)=>T.forEach((t,j)=>{if(t.foe!==q.foe)return;const dt=(now-t.t)/1e3,d=Math.hypot(t.x+t.vx*dt-q.x,t.z+t.vz*dt-q.z);if(d<350+dt*(t.n<3?500:230))pair.push([d,i,j])}));pair.sort((a,b)=>a[0]-b[0]);const ui=new Set,uj=new Set;
  for(const [,i,j] of pair){if(ui.has(i)||uj.has(j))continue;ui.add(i);uj.add(j);const q=A[i],t=T[j],dt=Math.max(.2,(now-t.t)/1e3),vx=(q.x-t.x)/dt,vz=(q.z-t.z)/dt,g=.35;t.vx+=(vx-t.vx)*(t.n<3?1:g);t.vz+=(vz-t.vz)*(t.n<3?1:g);t.x=q.x;t.z=q.z;t.t=now;t.n++;step_(t)}
  A.forEach((q,i)=>{if(!ui.has(i))T.push({foe:q.foe,x:q.x,z:q.z,vx:0,vz:0,t:now,t0:now,n:1,c:-1})});
  /* verschwunden: nur wenn das Protokoll zur selben Zeit einen abgeschossenen oder abgestuerzten Spieler nennt, war es ein Verlust. Sonst hat er das Gefecht verlassen oder ist gelandet */
  const gone=T.filter(t=>now-t.t>4000);if(gone.length){FL.tr=T.filter(t=>now-t.t<=4000);const mass=gone.length>3&&gone.length>FL.tr.length;if(!mass)for(const t of gone)if(!t.foe&&t.n>25&&Math.hypot(t.vx,t.vz)>55&&!homeNear(t))setTimeout(()=>lost(t,k),7000)}
  const p=live.pos;if(!p||!live.mv||live.mv.v<60){FL.own=null;return}const low=live.agl!=null&&live.agl<220,c=flCell(p[0],p[1]);if(FL.own===c)return;FL.own=c;match_();
  /* sicherer Tiefflug zaehlt nur, wo die Flugabwehr in der Naehe noch steht */
  const calm=S.dead.some(i=>{const o=objs()[i];return o&&o.t!==cfg().team&&/^(sam_|ship)/.test(o.k)&&Math.hypot(o.x-p[0],o.z-p[1])<25e3});flAdd(c,[[low?0:1,calm?0:1]])}
const homeNear=t=>objs().some(o=>o.t===cfg().team&&(o.k==='airfield'||o.k==='main'||o.c==='aircraftcarrier')&&Math.hypot(o.x-t.x,o.z-t.z)<5000);
function match_(){if(FL.cm)return;FL.cm=1;const k=learnKey();FL.m[k]=(FL.m[k]||0)+1;FL.qm[k]=(FL.qm[k]||0)+1;flDirty=1}
function step_(t){const v=Math.hypot(t.vx,t.vz);if(t.n<4||v<55)return;const c=flCell(t.x,t.z);if(c===t.c)return;t.c=c;const s=t.vx/v,q=t.vz/v;match_();flAdd(c,t.foe?[[6,1],[7,s],[8,q]]:[[4,1],[9,s],[10,q]])}
function lost(t,k){if(!live.on||learnKey()!==k||live.map!==S.map)return;const L=live.raw.filter(q=>q.at&&q.at>t.t-6000&&q.at<t.t+9000&&!q.fl);
  for(const q of L){const m=String(q.msg||'').replace(/[\u200b\t]/g,' ').trim();if(live.me&&m.includes(live.me))continue;
    /* Opfer mit Flugzeug am Ende, oder "Name (Flugzeug) has crashed" */
    if(/\([^()]+\)\.?$/.test(m)&&/shot down|destroyed|abgeschossen|zerst/i.test(m)||/^[^()]*\([^()]+\) (has crashed|ist abgest)/i.test(m)){q.fl=1;flAdd(flCell(t.x,t.z),[[5,1]]);return}}}
/* eigener Abschuss, aufgerufen aus learn.js */
function flOwnLost(f,low){if(f.key===learnKey()&&!f.fl){f.fl=1;flAdd(flCell(f.x,f.z),[[low?2:3,1]])}}

/* ---------- Gemeinsame Zaehlung ---------- */
async function flLoad(map){const n=FL.net[map]||={at:0};if(FL.up===0||n.b||Date.now()-n.at<20*60e3)return;n.b=1;try{const r=await fetch('/api/flights?map='+map,{signal:AbortSignal.timeout(12000)});if(r.status===404)FL.up=0;if(r.ok){const d=await r.json();n.d={};n.m={};for(const s of d.sides){n.d[map+'|'+s.side]=Object.fromEntries(s.c.map(a=>[a[0],a.slice(1)]));n.m[map+'|'+s.side]=s.m}FL.up=1;FL.at=0;if(S.map===map&&S.p&&d.sides.length&&!busy)refresh(1)}}catch(e){}n.at=Date.now();n.b=0}
async function flSend(){if(FL.share!==1||FL.up===0||FL.sb)return;const k=Object.keys(FL.q).find(k=>Object.keys(FL.q[k]).length);if(!k)return;FL.sb=1;const [map,side]=k.split('|'),C=Object.entries(FL.q[k]).slice(0,600),m=Math.min(5,FL.qm[k]||0),sent=Object.fromEntries(C.map(([c,a])=>[c,a.slice()]));
  try{const r=await fetch('/api/flights',{method:'POST',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(12000),body:JSON.stringify({map,side:+side,m,c:C.map(([c,a])=>[+c,...a])})});
    if(r.status===404)FL.up=0;if(r.ok||r.status===400){for(const [c] of C){const q=FL.q[k][c];const s=sent[c];delete FL.q[k][c];if(q.some((v,i)=>v!==s[i]))FL.q[k][c]=q.map((v,i)=>+(v-s[i]).toFixed(2))}if(FL.qm[k])FL.qm[k]-=m;flDirty=1;flSave()}}catch(e){}FL.sb=0}
function flShare(v){FL.share=v;flDirty=1;flSave();if(v)flSend();liveSig='';liveBox();if(S.p&&S.tab==='ziele')drawRight()}
setInterval(flSend,90e3);

/* ---------- Fuer den Rechner ---------- */
/* Geteilte Zaehlung enthaelt die eigene schon, sonst werden beide addiert */
function flMerge(k){const a=FL.d[k]||{},n=FL.net[S.map]?.d?.[k]||{},o={};for(const c of new Set([...Object.keys(a),...Object.keys(n)])){const x=a[c],y=n[c];o[c]=!x?y:!y?x:FL.share===1?(y[4]+y[6]+y[0]+y[1]>=x[4]+x[6]+x[0]+x[1]?y:x):x.map((v,i)=>v+y[i])}return o}
const flSum=(o,i)=>{let s=0;for(const c in o)s+=o[c][i];return s};
/* neue Fassung hoechstens alle drei Minuten, damit nicht dauernd alles neu gerechnet wird */
function flId(){const k=learnKey();if(FL.k!==k||Date.now()-FL.at>180e3){flLoad(S.map);FL.k=k;FL.at=Date.now();const [m,s]=k.split('|'),me=flMerge(k),ot=flMerge(m+'|'+(1-s)),sig=k+JSON.stringify([0,4,5,6].map(i=>flSum(me,i)))+flSum(ot,4);
    if(sig!==FL.sig){FL.sig=sig;const G=Array.from({length:FN*FN},(_,c)=>{const a=me[c],b=ot[c];return a||b?[a?a[0]:0,a?a[1]:0,a?a[2]:0,a?a[3]:0,a?a[4]:0,a?a[5]:0,(a?a[6]:0)+(b?b[4]:0),(a?a[7]:0)+(b?b[9]:0),(a?a[8]:0)+(b?b[10]:0)]:null});
      FL.g=G;FL.id=k+'#'+(++FL.ver);const net=FL.net[m]?.m||{};FL.cnt={own:flSum(me,0)+flSum(me,1),mate:flSum(me,4),foe:G.reduce((q,a)=>q+(a?a[6]:0),0),m:Math.round(FL.share===1?Math.max(net[k]||0,FL.m[k]||0):(net[k]||0)+(FL.m[k]||0)),lost:flSum(me,2)+flSum(me,3)+flSum(me,5)};wk.postMessage({op:'flights',id_:0,id:FL.id,g:G})}}
  return FL.cnt.own+FL.cnt.mate+FL.cnt.foe>0?FL.id:null}
/* zweiter Rechner des Commanders */
function flTo(w){if(FL.g&&w.fl!==FL.id){w.fl=FL.id;return w.go('flights',{id:FL.id,g:FL.g})}}

/* ---------- Anzeige ---------- */
function flAsk(){if(FL.share!=null||FL.up===0)return null;return el('div',{class:'fell'},el('b',{},_t('Aus allen Flügen lernen?','Learn from everyone\'s flights?')),el('p',{class:'mu'},_t('Du gibst weiter, in welchen Kartenfeldern Flugzeuge unterwegs waren und wo welche verloren gingen: du, deine Mitspieler und sichtbare Gegner. Ohne Namen, ohne Uhrzeit, ohne einzelne Flugwege.','You share which map squares aircraft flew through and where some were lost: you, your teammates and visible enemies. No names, no times, no individual flight paths.')),el('div',{class:'seg'},el('button',{type:'button',on:{click:()=>flShare(1)}},_t('Ja, mitmachen','Yes, take part')),el('button',{type:'button',on:{click:()=>flShare(0)}},_t('Nur bei mir lernen','Learn on my device only'))))}
function flBox(){flId();const c=FL.cnt,any=c.own+c.mate+c.foe>0;return el('div',{class:'sec','data-t':'ziele'},el('h3',{},_t('Aus Flügen gelernt','Learned from flights')),el('p',{class:'mu'},any?_t(`Ausgewertet: ${c.m>0?`${nf(c.m)} Gefecht${c.m===1?'':'e'} auf dieser Karte und Seite`:'Flüge von der anderen Seite dieser Karte'}. Daraus kommen die Wege der Gegner und die Stellen, an denen viele verloren gehen oder sicher durchkommen.`,`Evaluated: ${c.m>0?`${nf(c.m)} match${c.m===1?'':'es'} on this map and side`:'flights from the other side of this map'}. They show enemy flight paths, places where many are lost and places that are safe to pass.`):_t('Hier gibt es noch keine Flüge. Sobald Live verbunden ist, zählt jeder Flug mit: deiner, der deiner Mitspieler und der sichtbaren Gegner.','No flights here yet. Once live is connected, every flight counts: yours, your teammates\' and those of visible enemies.')),
  FL.up===0?null:el('label',{class:'ck'},el('input',{type:'checkbox',checked:FL.share===1,on:{change:e=>flShare(e.target.checked?1:0)}}),_t('Meine Zählung anonym mit allen teilen','Share my counts anonymously with everyone')),
  any&&Object.keys(FL.d).length?el('div',{class:'seg',style:'margin-top:10px'},el('button',{type:'button',on:{click:()=>{if(confirm(_t('Alle eigenen Flugdaten in diesem Browser löschen?','Delete all your flight data in this browser?'))){FL.d={};FL.q={};FL.m={};FL.qm={};flDirty=1;flSave();FL.at=0;refresh(1)}}}},_t('Eigene Flugdaten löschen','Delete my flight data'))):null)}
