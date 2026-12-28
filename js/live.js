'use strict';
/* Live: liest die Schnittstelle, die War Thunder selbst unter localhost:8111 anbietet (Karte, Lage, Kampfprotokoll).
   Alles bleibt im Browser. Gegner erscheinen nur, wenn die Spielkarte sie auch zeigt. */
const API='http://localhost:8111/',HOLD=90e3;
const live={on:0,from:null,pos:null,o:[],t:0,last:0,n:0,err:'',key:'',map:null,first:0,hd:null,tas:0,H:null,gen:null,type:'',names:null,ld:0,lt:0,hist:[],dead:{},parts:{},open:[],seen:new Set(),msg:null,follow:0,
  me:'',vol:.6,warn:1,raw:[],cand:[],near:{}};
try{const s=JSON.parse(localStorage.getItem('nefp-live')||'{}');for(const k of['me','vol','warn','follow'])if(k in s)live[k]=s[k]}catch(e){}
const lsave=()=>{try{localStorage.setItem('nefp-live',JSON.stringify({me:live.me,vol:live.vol,warn:live.warn,follow:live.follow}));
  sessionStorage.setItem('nefp-dead',JSON.stringify({key:live.key,lt:live.lt,ld:live.ld,at:Date.now(),dead:live.dead,parts:live.parts}))}catch(e){}};
const num=v=>typeof v==='number'&&isFinite(v),ok=()=>live.last&&Date.now()-live.last<6000;

/* ---------- Hinweise: Ton (sound.js) und Text auf der Karte ---------- */
const COL=['Grüne Zone','Gelbe Zone','Rote Zone','Tiefrote Zone'],ZK=['','yellow','red','deepred'],hv={at:{}};
/* key/gap: dieselbe Meldung nicht dauernd wiederholen, prio: wichtigere unterbricht */
function say(key,text,{prio=1,gap=20,id=key,turn=0}={}){const now=Date.now();if(now-(hv.at[id]||0)<gap*1e3)return false;if(live.msg&&now-live.msg.t<2500&&live.msg.prio>prio)return false;
  hv.at[id]=now;live.msg={text,prio,t:now};hud();if(live.warn){snd.vol=live.vol;play([key,turn?(turn>0?'turn_right':'turn_left'):null].filter(Boolean),prio)}return true}
const turnT=(d,h)=>` ${d>0?'Rechts':'Links'} auf Kurs ${HD(Math.round(h/10)*10%360)}.`;

/* ---------- Karte ---------- */
function liveIn(o,i){
  if(!i||i.valid===false||!Array.isArray(o)||!Array.isArray(i.map_min)||!Array.isArray(i.map_max)||![...i.map_min,...i.map_max].every(num)){live.o=[];live.pos=null;live.wait=1;return}
  live.wait=0;const [x0,z0]=i.map_min,[x1,z1]=i.map_max,wx=x=>x0+x*(x1-x0),wz=y=>z1-y*(z1-z0);if(!(x1>x0&&z1>z0))return;live.half=(x1-x0)/2;
  live.o=o.slice(0,1200).map(q=>{const c=Array.isArray(q['color[]'])?q['color[]'].map(Number):[1,3,5].map(k=>parseInt(String(q.color||'').slice(k,k+2),16)||0),f=num(q.sx)&&num(q.ex),x=f?(q.sx+q.ex)/2:q.x,y=f?(q.sy+q.ey)/2:q.y;if(!num(x)||!num(y)||f&&q.sx===q.ex&&q.sy===q.ey)return null;
    const me=q.icon==='Player';return{type:String(q.type||''),icon:String(q.icon||''),x:wx(x),z:wz(y),dx:num(q.dx)?q.dx:0,dy:num(q.dy)?q.dy:0,foe:!me&&c[0]>c[2]+40&&c[0]>c[1]+40,me}}).filter(Boolean);
  const me=live.o.find(q=>q.me);live.pos=me?[me.x,me.z]:null;if(me&&(me.dx||me.dy))live.hd=Math.atan2(me.dx,-me.dy);
  const now=Date.now(),R=6;live.hist.push({t:now,me:live.pos,fr:live.o.filter(q=>q.type==='aircraft'&&!q.foe).map(q=>[q.x,q.z]),rd:live.o.filter(q=>q.foe&&(q.icon==='Radar'||q.icon==='SAM')).map(q=>[q.x,q.z,q.icon])});while(live.hist.length&&now-live.hist[0].t>HOLD)live.hist.shift();
  if(live.follow&&live.pos&&view){view.x=live.pos[0];view.z=live.pos[1]}
  if(detect())return;liveSpots();draw()}
/* Karte und Seite an Flugfeldern und Depots erkennen. Weil es jede Karte auch gespiegelt gibt, passen immer zwei Lagen:
   Welche SAMs der Gegner hat, verraten dann eigene Schiffe und Radare. Reicht das nicht, fragt die Seite einmal nach. */
const SHIP=/^Missile/;
function misfit(id,v,t,e){const I=live.names?.icons;if(!I)return 0;const ex={},ob={};for(const o of D.maps[id].v[v])if(o.t===t&&(o.k==='ship'||['sam_s','sam_l','ewr'].includes(o.k)))for(const [u,n] of D.comps[o.e[e]]||[]){const k=I[u];if(k&&(SHIP.test(k)||k==='Radar'))ex[k]=(ex[k]||0)+n}
  for(const q of live.o)if(!q.foe&&q.type==='ground_model'&&(SHIP.test(q.icon)||q.icon==='Radar'))ob[q.icon]=(ob[q.icon]||0)+1;
  let p=0;for(const k in ob){const d=ob[k]-(ex[k]||0);if(d>0)p+=d*(SHIP.test(k)?4:1)}for(const k in ex)p+=Math.max(0,ex[k]-(ob[k]||0))*.1;return p}
const fitEra=(id,v,t)=>Math.min(...(S.p?erasFor(P[S.p].br):D.eras.map((_,i)=>i)).map(e=>misfit(id,v,t,e)));
function detect(){const f=live.o.filter(q=>q.type==='airfield');if(f.length<2)return 0;let c=[];
  for(const id in D.maps)if(!live.half||Math.abs(D.maps[id].half-live.half)<4000)for(const v of['a','b'])for(const t of[1,2]){const A=D.maps[id].v[v].filter(o=>o.rw);let n=0;for(const q of f)if(A.some(o=>(o.t!==t)===q.foe&&Math.hypot(o.x-q.x,o.z-q.z)<2500))n++;if(n>=2&&n>=f.length*.6)c.push({n,id,v,t})}
  const mx=Math.max(0,...c.map(q=>q.n));c=c.filter(q=>q.n===mx);live.map=c.length?c[0].id:null;if(!c.length)return 0;
  const isCur=q=>q.id===S.map&&q.v===cfg().variant&&q.t===cfg().team,place=c[0].id+[...f].filter(q=>!q.foe).length;
  if(live.known&&live.known.id===c[0].id&&c.some(q=>q.v===live.known.v&&q.t===live.known.t))c=c.filter(q=>q.v===live.known.v&&q.t===live.known.t);
  else{live.known=null;if(c.length>1){c.forEach(q=>q.p=fitEra(q.id,q.v,q.t));c.sort((a,b)=>a.p-b.p||isCur(b)-isCur(a));if(c[1].p-c[0].p>=3)live.known=c[0];else c.sort((a,b)=>isCur(b)-isCur(a))}else live.known=c[0]}
  live.ask=live.known?null:c;const b=c[0],k=[b.id,b.v,b.t].join(),same=isCur(b);if(live.key===k&&same)return 0;
  const fresh=live.key!==k;live.key=k;if(fresh){live.dead={};live.parts={};live.open=[];restore(k)}
  if(same){if(fresh)syncDead();return 0}
  S.map=b.id;S.foe=b.t===2?'ost':'west';const mn=D.maps[b.id].v[b.v].find(o=>o.k==='main'&&o.t===b.t),sd=sideList();S.side=Math.hypot(mn.x-sd[0].x,mn.z-sd[0].z)<5000?0:1;
  S.oi=null;S.spots=[];S.spawn=null;S.force=null;view=null;S.dead=Object.keys(live.dead).map(Number);closeTip();if(S.p)refresh();return 1}
function setFoe(q){live.known=q;live.ask=null;live.hist=[];live.ld=0;live.lt=0;detect();liveBox()}
function restore(k){try{const s=JSON.parse(sessionStorage.getItem('nefp-dead')||'null');if(s&&s.key===k&&Date.now()-s.at<30*60e3){live.dead=s.dead||{};live.parts=s.parts||{};live.ld=s.ld||0;live.lt=s.lt||0}}catch(e){}}
/* Einzelne Fahrzeuge zu Zielen buendeln. Was schon auf der Karte steht, bleibt weg */
const LK=q=>q.type!=='ground_model'?null:/^(SAM|SPAA|AirDefence|Airdefence)$/i.test(q.icon)?'spaa':/^Missile|Carrier|Cruiser|Frigate|^Destroyer|Battleship|Boat|^Ship/i.test(q.icon)?'ship':/Tank$|^IFV|^APC|TankDestroyer|Tracked|^SPG/i.test(q.icon)?'column':/Wheeled|Truck/i.test(q.icon)?'convoy':null;
function liveSpots(){if(!loaded[S.map]||busy||!live.map||!S.p||Date.now()-live.t<8000)return;live.t=Date.now();const t=cfg().team,B=D.maps[S.map].v[cfg().variant],cl=[];
  for(const q of live.o){if(!q.foe)continue;const k=LK(q);if(!k||B.some(o=>o.t!==t&&(k==='ship')===(o.k==='ship')&&(o.p||[[o.x,o.z]]).some(p=>Math.hypot(p[0]-q.x,p[1]-q.z)<(k==='ship'?6000:1500))))continue;
    let c=cl.find(c=>(c.k==='ship')===(k==='ship')&&Math.hypot(c.x-q.x,c.z-q.z)<2000);if(!c)cl.push(c={x:q.x,z:q.z,n:0,ks:{}});c.x=(c.x*c.n+q.x)/(c.n+1);c.z=(c.z*c.n+q.z)/(c.n+1);c.n++;c.ks[k]=(c.ks[k]||0)+1;c.k=Object.entries(c.ks).sort((a,b)=>b[1]-a[1])[0][0]}
  const old=S.spots.filter(o=>o.live),nw=cl.sort((a,b)=>b.n-a.n).slice(0,24),mv=Math.hypot((live.pos?.[0]??0)-(live.from?.[0]??0),(live.pos?.[1]??0)-(live.from?.[1]??0));
  const same=old.length===nw.length&&nw.every(c=>old.some(o=>o.k===c.k&&Math.hypot(o.x-c.x,o.z-c.z)<900));
  if(same&&!(S.here&&mv>6000)&&live.first)return;live.first=1;
  const cur=S.oi!=null?objs()[S.oi]:null,man=S.spots.filter(o=>!o.live),none=D.comps.findIndex(c=>!c.length);live.from=live.pos;
  const like=k=>k==='spaa'?B.find(o=>o.k==='cover'&&o.t!==t):k==='ship'?[...B,...Object.values(D.maps).flatMap(m=>m.v.a)].find(o=>o.k==='ship'&&o.t!==t&&o.c==='frigate'):null;
  S.spots=[...man,...nw.map(c=>({k:c.k,t:3-t,i:1,me:1,live:1,n:c.n,x:Math.round(c.x),z:Math.round(c.z),e:like(c.k)?.e||D.eras.map(()=>none)}))];
  if(cur&&cur.live){const j=S.spots.map((o,i)=>[o,i]).filter(([o])=>o.live&&o.k===cur.k).sort((a,b)=>Math.hypot(a[0].x-cur.x,a[0].z-cur.z)-Math.hypot(b[0].x-cur.x,b[0].z-cur.z))[0];S.oi=j&&Math.hypot(j[0].x-cur.x,j[0].z-cur.z)<6000?baseN()+j[1]:null}
  else if(cur&&cur.me)S.oi=baseN()+S.spots.indexOf(cur);
  if(typeof openTip==='number'&&openTip>=baseN())closeTip();refresh(1)}

/* ---------- Abschuesse aus dem Kampfprotokoll ----------
   Das Protokoll nennt Einheit und Schuetze, aber keinen Ort. Der wird aus eigener Position, Flugspuren des Teams und verschwundenen Radarsymbolen bestimmt. */
const ACQ=/cwar|p_12$|9s18|aew/,TELAR=/9a310|buk_m3_launcher/;
/* Wiederkehr in Sekunden: Fruehwarnradar 900, Depots 900, Flak an Depots und SAMs 720. SAM-Stellungen und Schiffe haben keinen Zeitgeber */
const BACK={ewr:900,fuel:900,ammo:900,base:900,cover:720};
const unitsAt=(o,e=S.era)=>o.k==='fuel'||o.k==='ammo'||o.k==='base'?[['#'+o.k,1]]:D.comps[o.e[e]]||[];
function parse(msg){if(!live.names)return null;const m=msg.replace(/\u200b/g,'').replace(/\t/g,' ').replace(/\.$/,'');for(const n of live.nk){if(!m.endsWith(n))continue;const pre=m.slice(0,-n.length).trimEnd(),v=live.names.verbs.find(v=>pre.endsWith(v));if(v)return{units:live.names.names[n],name:n,by:pre.slice(0,-v.length).trim()}}return null}
/* Welche Einheiten muessen weg sein, damit die Stellung nicht mehr schiesst */
function need(o){const U=unitsAt(o);if(o.k==='sam_s'||o.k==='sam_l'){const tel=U.filter(([u])=>TELAR.test(u));if(tel.length)return tel;const r=U.filter(([u])=>/radar|fcs/.test(u)&&(!ACQ.test(u)));return r.length?r:U}return U}
function guess(k,mine,now){const O=objs(),t=cfg().team,h=live.hist,rec=h.filter(q=>now-q.t<75e3),cur=h[h.length-1];
  const c=[];O.forEach((o,i)=>{if(o.t===t||o.me||S.dead.includes(i)||!unitsAt(o).some(([u])=>k.units.includes(u)))return;const P=o.p||[[o.x,o.z]],dd=(a)=>Math.min(...P.map(p=>Math.hypot(p[0]-a[0],p[1]-a[1])));
    let d=1e9;for(const q of rec){if(mine){if(q.me)d=Math.min(d,dd(q.me))}else for(const f of q.fr)d=Math.min(d,dd(f))}
    const was=rec.some(q=>q.rd.some(r=>dd(r)<1500&&(r[2]==='Radar'||o.k!=='ewr'))),is=cur&&cur.rd.some(r=>dd(r)<1500&&r[2]==='Radar');
    if(was&&!is)d*=.25;c.push({oi:i,d})});return c.sort((a,b)=>a.d-b.d)}
function onKill(k,now,hist){const mine=!!live.me&&k.by.includes(live.me),big=k.units.some(u=>/^#|sam_|samp_t|chusam|buk_m3|aew/.test(u)||objs().some(o=>o.k==='ship'&&unitsAt(o).some(([q])=>q===u)));
  const c=guess(k,mine,now);if(!c.length)return;
  if(!big){if(mine&&c[0].d<9000)hit(c[0].oi,k,now,1);return}
  // Ohne Flugspur (vor dem Verbinden) zaehlt nur, was eindeutig ist
  const one=c.length===1,near=!hist&&c[0].d<(mine?9e4:15e3)&&(c.length<2||c[1].d>c[0].d*(mine?1.35:2)+(mine?3000:9000));
  if(one||near)hit(c[0].oi,k,now,one||mine?1:0);
  else{const o=objs()[c[0].oi],nd=need(o);if(o.k.startsWith('sam')&&!nd.some(([u])=>k.units.includes(u)))return;
    const sig=k.name;let q=live.open.find(q=>q.name===sig);if(!q)live.open.push(q={name:sig,k,n:0,t:now,cand:[]});q.n++;q.t=now;q.cand=c.slice(0,6).map(x=>x.oi)}}
function hit(oi,k,now,sure){const o=objs()[oi],P=live.parts[oi]||={},nd=need(o);P[k.name]=(P[k.name]||0)+1;
  // je Name zaehlen, weil z. B. beide S-300-Radare gleich heissen
  const by={};for(const [u,n] of unitsAt(o)){const nm=Object.keys(P).find(q=>live.names.names[q]?.includes(u))||u;(by[nm]||={n:0,req:0}).n+=n;if(nd.some(([v])=>v===u))by[nm].req=1}
  if(Object.entries(by).every(([nm,b])=>!b.req||(P[nm]||0)>=b.n))setDead(oi,now,sure)}
function setDead(oi,now,sure){if(S.dead.includes(oi))return;const o=objs()[oi],s=BACK[o.k];live.dead[oi]={at:now,back:s?now+s*1e3:null,sure};delete live.parts[oi];if(['sam_s','sam_l','ship'].includes(o.k)&&Date.now()-now<15e3)say('target_down',`${oname(o)} zerstört. Karte angepasst.`,{gap:2,id:'down'+oi});syncDead()}
function syncDead(){S.dead=[...new Set([...S.dead,...Object.keys(live.dead).map(Number)])];lsave();if(S.p){clearTimeout(live.rf);live.rf=setTimeout(()=>refresh(1),300)}}
function revive(oi,voice){const o=objs()[oi];delete live.dead[oi];delete live.parts[oi];S.dead=S.dead.filter(x=>x!==oi);if(voice&&o)say('site_back',`${oname(o)} steht wieder.`,{gap:5,id:'back'+oi});lsave();clearTimeout(live.rf);live.rf=setTimeout(()=>refresh(1),300)}
/* von app.js bei jedem Klick auf zerstoert / steht wieder */
function liveKill(i,isDead){if(!live.on)return;if(isDead){const s=BACK[objs()[i]?.k];live.dead[i]={at:Date.now(),back:s?Date.now()+s*1e3:null,sure:1,man:1};const U=unitsAt(objs()[i]);live.open=live.open.filter(q=>!q.cand.includes(i)||(q.n-=U.filter(([u])=>q.k.units.includes(u)).reduce((a,[,n])=>a+n,0)||1)>0)}else{delete live.dead[i];delete live.parts[i]}lsave()}
function timers(){if(Object.keys(live.dead).some(i=>!S.dead.includes(+i)))syncDead();const now=Date.now(),cur=live.hist[live.hist.length-1];for(const i in live.dead){const q=live.dead[i],o=objs()[i];if(!o)continue;if(q.back&&now>q.back)revive(+i,o.k==='ewr');
    // Radarsymbol wieder sichtbar: Zuordnung war falsch
    else if(!q.sure&&now-q.at>25e3&&cur?.rd.some(r=>r[2]==='Radar'&&Math.hypot(r[0]-o.x,r[1]-o.z)<1200))revive(+i,1)}
  live.open=live.open.filter(q=>now-q.t<12*60e3)}
function onLog(L){const now=Date.now(),hist=!live.ld,lastT=L.length?L[L.length-1].time:0,ks=[];
  for(const q of L){if(!num(q.id))continue;live.raw.push(q);if(live.raw.length>1500)live.raw.splice(0,300);scoreMsg(q);if(num(q.time)&&q.time<live.lt-30){ks.length=0;if(!hist){live.known=null;live.dead={};live.parts={};live.open=[];S.dead=[];S.spots=[]}live.seen.clear()}live.ld=Math.max(live.ld,q.id);if(num(q.time))live.lt=q.time;const k=parse(String(q.msg||''));if(k){ks.push([k,now-(num(q.time)?(lastT-q.time)*1e3:0)]);k.units.forEach(u=>live.seen.add(u))}
    const pl=String(q.msg||'').match(/^(.*?) \(([^()]*)\)/);if(pl&&P[live.type]&&pl[2].replace(/^[^\w]+/,'')===P[live.type].n){const n=pl[1].trim();if(!live.cand.includes(n)){live.cand.unshift(n);live.cand.length=Math.min(6,live.cand.length)}}}
  if(!live.map||!S.p)return;if(live.ask&&live.me)for(const [k] of ks)if(k.by.includes(live.me)){const w=live.ask.filter(q=>D.maps[q.id].v[q.v].some(o=>o.t!==q.t&&!['strong'].includes(o.k)&&D.comps[o.e[S.era]]?.some(([u])=>k.units.includes(u))));if(w.length===1){setFoe(w[0]);return}}if(hist||ks.length)guessEra();for(const [k,t] of ks)onKill(k,t,hist)}
/* Match-BR aus den gemeldeten Einheiten ableiten */
function guessEra(){const E0=erasFor(P[S.p].br),c_=cfg(),mf=E0.map(e=>misfit(S.map,c_.variant,c_.team,e)),mn=Math.min(...mf),E=E0.filter((e,i)=>mf[i]<mn+2),B=D.maps[S.map].v[cfg().variant];let b=null;for(const e of E){const U=new Set(B.flatMap(o=>(D.comps[o.e[e]]||[]).map(c=>c[0])));let n=0;live.seen.forEach(u=>{if(U.has(u))n++});if(!b||n>b.n||n===b.n&&e===S.era)b={e,n}}if(b&&(b.n>1||!E.includes(S.era))&&b.e!==S.era){S.era=b.e;clearTimeout(live.rf);live.rf=setTimeout(()=>refresh(1),300)}}

/* ---------- Waechter: Zone hier, Zone voraus, Hoehe, Gegnerjaeger ---------- */
const gd={lv:null,cand:null,n:0,high:0};
function zoneAt(x,z){if(!zones||!D.maps[S.map])return null;const h=D.maps[S.map].half,N=zones.n,i=Math.floor((x+h)/(2*h)*N),j=Math.floor((z+h)/(2*h)*N);if(i<0||j<0||i>=N||j>=N)return null;const c=j*N+i,k=zones.cls[c];
  let l=k===9?0:Math.min(3,k),high=0;const agl=live.H==null?0:live.H-(zones.g?zones.g[c]:0);if(k!==9&&agl>80&&zones.top[c]<5e4&&agl>zones.top[c]+20){high=1;l=Math.max(l,agl>400?3:2)}
  return{l,high,agl,top:zones.top[c]}}
function ahead(hd,v,T){let mx=0,sum=0,first=null;const [x,z]=live.pos;for(let t=3;t<=T;t+=3){const q=zoneAt(x+Math.sin(hd)*v*t,z+Math.cos(hd)*v*t);if(!q)continue;if(q.l>mx){mx=q.l}sum+=q.l;if(!first||q.l>first.l)first={l:q.l,t}}return{mx,sum,first}}
/* bester Ausweichkurs: wenig Gefahr auf den naechsten 30 Sekunden, weg von (x,z) */
function escape_(v,f,from){let b=null;for(const d of[20,-20,40,-40,60,-60,90,-90,120,-120,150,-150,180]){const h=live.hd+d*Math.PI/180,q=ahead(h,v,30);let s=q.sum+Math.abs(d)/60;if(from){const x=live.pos[0]+Math.sin(h)*v*20,z=live.pos[1]+Math.cos(h)*v*20;s-=Math.min(8,(Math.hypot(x-from[0],z-from[1])-Math.hypot(live.pos[0]-from[0],live.pos[1]-from[1]))/1000)}if(!b||s<b.s-.5)b={d,s}}
  return b&&(from||b.s<f.sum-2)?{d:b.d,t:turnT(b.d,((live.hd*180/Math.PI+b.d)%360+360)%360)}:{d:0,t:''}}
const clockT=(x,z)=>Math.round((((Math.atan2(x-live.pos[0],z-live.pos[1])-live.hd)*180/Math.PI+720)%360)/30)||12;
/* Neues in der Naehe: Symbol, das vorher nirgends in Reichweite einer Bewegung stand */
function fresh(){const now=Date.now(),A=live.near,first=!live.nearOn;live.nearOn=1;let hit=null;for(const q of live.o){if(!q.foe)continue;const air=q.type==='aircraft',k=air?'f':/^(SAM|SPAA)$/i.test(q.icon)?'s':null;if(!k)continue;if(k==='s'&&objs().some(o=>!o.me&&o.t!==cfg().team&&Math.hypot(o.x-q.x,o.z-q.z)<2500))continue;const L=A[k]||=[],R=air?6000:900,p=L.find(p=>Math.hypot(p.x-q.x,p.z-q.z)<R);if(p){p.x=q.x;p.z=q.z;p.t=now;continue}L.push({x:q.x,z:q.z,t:now});if(first||!live.pos)continue;const d=Math.hypot(q.x-live.pos[0],q.z-live.pos[1]);if(d<(air?25000:16000)&&(!hit||d<hit.d))hit={k,d,q}}
  for(const k in A)A[k]=A[k].filter(p=>now-p.t<(k==='f'?20e3:240e3));return hit}
function guard(){const nw=live.pos?fresh():null;if(!live.pos||!zones||live.hd==null||live.map!==S.map)return;const here=zoneAt(...live.pos);if(!here)return;live.here=here;const v=live.tas/3.6;
  if(v<60){gd.lv=null;return}
  if(gd.cand===here.l)gd.n++;else{gd.cand=here.l;gd.n=1}
  const old=gd.lv??0,f=ahead(live.hd,v,30),ad=Math.max(here.l,f.mx)>=2?escape_(v,f):{d:0,t:''};
  if(nw){const e=escape_(v,f,[nw.q.x,nw.q.z]);say(nw.k==='f'?'new_fighter':'new_sam',`${nw.k==='f'?'Neuer Gegnerjäger':'Neue Flugabwehr'}: ${km(nw.d)}, ${clockT(nw.q.x,nw.q.z)} Uhr.${e.t}`,{prio:3,gap:10,turn:e.d})}
  if(gd.n>=2&&here.l!==gd.lv){const up=here.l>old;gd.lv=here.l;if(up)here.high?say('too_high','Zu hoch, SAM-Radar sieht dich. Runter.',{prio:3,gap:12}):say('enter_'+ZK[here.l],`${COL[here.l]}.${ad.t}`,{prio:here.l>=2?3:2,gap:12,turn:ad.d});else if(old>=2&&here.l===0)say('clear','Frei, grüne Zone.',{gap:15})}
  else if(here.high&&gd.n>4)say('too_high','Zu hoch, SAM-Radar sieht dich. Runter.',{prio:2,gap:35});
  else if(f.mx>here.l&&f.first){const s=Math.max(5,Math.round(f.first.t/5)*5);say('ahead_'+ZK[f.mx],`${COL[f.mx]} in ${s} Sekunden.${ad.t}`,{prio:2,gap:f.mx>=2?22:45,turn:ad.d})}
  const b=live.o.filter(q=>q.foe&&q.type==='aircraft').map(q=>[Math.hypot(q.x-live.pos[0],q.z-live.pos[1]),q]).sort((a,b)=>a[0]-b[0])[0];
  if(b&&b[0]<12000)say('bandit',`Gegnerjäger ${km(b[0])}, ${clockT(b[1].x,b[1].z)} Uhr.`,{gap:30})}
function hud(){const b=$('#hud');if(!b)return;if(!live.on||!ok()||!live.pos){b.hidden=true;return}const h=live.here,m=live.msg&&Date.now()-live.msg.t<7000?live.msg.text.replace(h?COL[h.l]+'. ':/^$/,''):'';b.hidden=false;b.dataset.l=h?h.l:'';b.replaceChildren(el('b',{},h?COL[h.l]:'Zone wird berechnet'),el('span',{},m||(h&&h.top<5e4?`Höchstens ${nf(Math.max(20,Math.floor(h.top*.8/10)*10))} m über Grund`:'')))}

/* ---------- Abfrage ---------- */
async function get(u){const r=await fetch(API+u,{cache:'no-store',signal:AbortSignal.timeout(20000)}),t=await r.text();return t?JSON.parse(t):null}
async function pull(){const slow=live.n++%2===0,[o,i,s,h,q]=await Promise.all([get('map_obj.json'),get('map_info.json'),get('state').catch(()=>null),slow?get(`hudmsg?lastEvt=0&lastDmg=${live.ld}`).catch(()=>null):null,slow?get('indicators').catch(()=>null):null]);
  const was=ok();live.last=Date.now();live.err='';if(!live.on)return;if(!was&&!live.hello){live.hello=1;say('connected','Verbunden.',{gap:60})}
  if(live.ask&&!live.asked){live.asked=1;S.tab='live';if(S.p)drawRight();say('choose_enemy','Welche SAMs hat der Gegner? Bitte rechts wählen.',{prio:2,gap:120})}
  live.tas=s&&num(s['TAS, km/h'])?s['TAS, km/h']:0;live.H=s&&num(s['H, m'])?s['H, m']:null;
  if(q?.valid&&q.army==='air'&&q.type&&q.type!==live.type){live.type=q.type;if(P[q.type]&&!own(q.type))toggleOwn(q.type,true);if(P[q.type]?.lo_&&S.p!==q.type){liveIn(o,i);pick(q.type)}}
  liveIn(o,i);if(h&&Array.isArray(h.damage)&&h.damage.length&&live.names&&live.map)onLog(h.damage);timers();guard();hud()}
let pend=0;async function tick(){if(!live.on||pend)return;if(live.err&&Date.now()<live.retry)return;pend=1;try{await pull()}catch(e){if(!ok()){live.err='zu';live.retry=Date.now()+4000;try{live.perm='';for(const n of['loopback-network','local-network-access','local-network']){const p=await navigator.permissions.query({name:n}).catch(()=>null);if(p){live.perm=p.state;break}}}catch(x){}}}pend=0;liveBox();liveBtn()}
/* Takt aus einem Worker, damit der Browser ihn im Hintergrund nicht drosselt, waehrend das Spiel im Vordergrund ist */
function clock(on){live.wk?.terminate();live.wk=null;if(on){live.wk=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),1000)'])));live.wk.onmessage=tick;navigator.locks?.request('nefp-live',()=>new Promise(r=>live.rel=r)).catch(()=>{})}else live.rel?.()}
async function liveOn(b){if(!!b===!!live.on)return;live.on=b?1:0;S.live=live.on;Object.assign(live,{near:{},nearOn:0,asked:0,known:null,ask:null,first:0,t:0,n:0,err:'',retry:0,hello:0,key:'',type:'',last:0,ld:0,lt:0,hist:[],here:null,msg:null});gd.lv=null;
  if(!b){clock(0);live.o=[];live.from=live.pos=null;S.here=0;const c=S.oi!=null&&objs()[S.oi]?.live;S.spots=S.spots.filter(o=>!o.live);if(c)S.oi=null;live.dead={};live.open=[];if(S.p)refresh(1);hud();liveBtn();return}
  sndInit();S.tab='live';
  liveBtn();if(S.p){drawBar();refresh(1)}else liveNote();
  if(!live.names)try{live.names=await(await fetch('data/names.json'+VER)).json();live.names.verbs.sort((a,b)=>b.length-a.length);live.nk=Object.keys(live.names.names).sort((a,b)=>b.length-a.length)}catch(e){live.names=null}
  clock(1);tick()}
function liveBtn(){const b=$('#livebtn');if(!b)return;b.setAttribute('aria-pressed',String(!!live.on));b.textContent=!live.on?'Live verbinden':ok()?(live.wait?'Live: warte auf Gefecht':'Live verbunden'):live.err?'Live: kein Kontakt':'Live: suche Spiel';b.dataset.s=live.on?(ok()?'ok':'no'):'';if(!S.p)liveNote()}
function liveNote(){const n=$('#livenote');if(!n)return;n.hidden=!live.on||!!S.p;if(!n.hidden)n.replaceChildren(...(ok()?[el('p',{},'Verbunden. Sobald du im Flugzeug sitzt, öffnet sich dein Einsatz von selbst.')]:help()))}
function help(){return[el('p',{},live.err?'Kein Kontakt zum Spiel.':'Suche das laufende Spiel …'),
  live.perm==='denied'?el('p',{class:'am'},'Dein Browser blockiert den Zugriff. Klick links neben der Adresse auf das Symbol und erlaube „Apps auf dem Gerät“ oder „Lokales Netzwerk“. Dann neu laden.'):el('p',{class:'mu'},'Fragt der Browser nach Zugriff auf Apps oder Geräte in deinem Netzwerk, klick auf „Zulassen“. Das ist nur einmal nötig. War Thunder muss auf diesem Computer laufen.')]}

/* ---------- Anzeige rechts ---------- */
/* letztes Wort reicht, davor steht das Geschwaderkuerzel */
function setMe(n){live.me=n.trim().split(/\s+/).pop()||'';lsave();live.raw.forEach(scoreMsg);liveBox();drawRight()}
function liveSec(){return S.live?el('div',{class:'sec',id:'live'}):null}
let liveSig='';const chk=(t,v,fn)=>el('label',{class:'ck'},el('input',{type:'checkbox',checked:!!v,on:{change:e=>fn(e.target.checked?1:0)}}),t);
function liveBox(){const b=$('#live');if(!b)return;const O=objs(),K=ok(),fo=live.o.filter(q=>q.foe&&q.type==='aircraft'),me=live.pos,now=Date.now();
  const tg=ranks.filter(q=>O[q.oi]?.live).slice(0,5),D_=Object.entries(live.dead).filter(([i])=>O[i]).sort((a,b)=>b[1].at-a[1].at);
  const sig=JSON.stringify([K,live.map,live.err,live.perm,live.wait,fo.length,tg.map(q=>[q.oi,q.risk]),S.oi,S.here,!!me,busy,live.warn,!!live.ask,live.follow,live.me,SC.pts,live.cand,D_.map(([i,q])=>[i,q.back&&Math.ceil((q.back-now)/6e4)]),live.open.map(q=>[q.name,q.n,q.cand])]);
  if(b.children.length&&(sig===liveSig||b.contains(document.activeElement)&&document.activeElement.type==='text'))return;liveSig=sig;
  const kids=[el('h3',{},'Live aus dem Spiel')];
  if(!K)kids.push(...help());else{
    kids.push(el('p',{},live.wait?'Verbunden. Warte, bis du im Flugzeug sitzt.':live.map?`Verbunden, ${D.maps[live.map].n}.`:'Verbunden, aber das ist keine der vier Nuclear-Escalation-Karten.'),
      el('div',{class:'cks'},chk('Warntöne',live.warn,v=>{live.warn=v;lsave();if(v){sndInit();snd.vol=live.vol;play(['connected'],1)}}),
        chk('Karte folgt mir',live.follow,v=>{live.follow=v;lsave();draw()}),me?chk('Route ab meiner Position',S.here,v=>{S.here=v;live.from=live.pos;refresh(1)}):null,
        el('label',{class:'ck'},'Lautstärke ',el('input',{type:'range',min:.1,max:1,step:.1,value:live.vol,on:{change:e=>{live.vol=+e.target.value;lsave();sndInit();snd.vol=live.vol;play(['ahead_red'],3)}}})),
        el('label',{class:'ck nm'},'Dein Spielername ',el('input',{type:'text',value:live.me,placeholder:'damit eigene Treffer sicher zählen',list:'lnames',autocomplete:'off',on:{change:e=>{setMe(e.target.value)}}}),el('datalist',{id:'lnames'},live.cand.map(n=>el('option',{value:n}))),!live.me&&live.cand.length?el('div',{class:'opn'},el('span',{class:'mu'},'Bist du einer davon?'),...live.cand.slice(0,4).map(n=>el('button',{class:'btn',type:'button',on:{click:()=>setMe(n)}},n))):null)));
    if(live.ask)kids.push(el('div',{class:'opn ask'},el('span',{},el('b',{},'Welche SAMs hat der Gegner? '),'Das zeigt die Spielkarte hier nicht eindeutig. Bis du wählst, können Zonen und Warnungen falsch sein.'),...live.ask.map(q=>el('button',{class:'btn',type:'button',on:{click:()=>setFoe(q)}},q.t===2?'Ost (S-75, Buk, S-300)':'NATO (HAWK, Patriot)'))));
    if(live.open.length)kids.push(el('h4',{},'Zerstört, aber welche?'),el('p',{class:'mu'},'Das Spiel meldet den Abschuss, nicht den Ort. Bis du wählst, gilt die Stellung als aktiv.'),...live.open.map(q=>el('div',{class:'opn'},el('span',{},`${q.n}× ${q.name}`),...q.cand.filter(i=>O[i]&&!S.dead.includes(i)).map(i=>el('button',{class:'btn',type:'button',on:{click:()=>kill(i)}},oname(O[i]))),el('button',{class:'btn',type:'button',on:{click:()=>{live.open=live.open.filter(x=>x!==q);liveBox()}}},'Weiß nicht'))));
    if(SC.m.length&&live.me){const m=SC.m[SC.m.length-1];kids.push(el('div',{class:'ptl'},el('span',{},el('b',{},nf(m.pts)),' Punkte in diesem Gefecht'),el('button',{class:'link',type:'button',on:{click:()=>show('rank')}},RANKS[rankOf(SC.pts)][1])))}
    if(D_.length)kids.push(el('h4',{},'Zerstört'),el('ul',{class:'tl kl'},D_.map(([i,q])=>el('li',{},el('span',{},oname(O[i]),el('small',{class:'mu',style:'display:block'},(q.back?`kommt in etwa ${Math.max(1,Math.ceil((q.back-now)/6e4))} min wieder`:'bleibt nach heutigem Stand weg')+(q.sure?'':', Ort vermutet'))),el('button',{class:'btn',type:'button',on:{click:()=>kill(+i)}},'Steht noch')))));
    if(tg.length)kids.push(el('h4',{},'Fahrende Ziele, bestes zuerst'),el('ul',{class:'tl'},tg.map(q=>{const o=O[q.oi];return el('li',{},el('button',{type:'button','aria-pressed':String(q.oi===S.oi),on:{click:()=>target(q.oi)}},el('span',{},KIND[o.k]),lvEl(q.risk),el('span',{class:'mu'},`${o.n} Fahrzeug${o.n>1?'e':''}${me?', '+km(Math.hypot(o.x-me[0],o.z-me[1]))+' entfernt':''}`)))})))}
  b.replaceChildren(...kids.filter(Boolean))}
function paintLive(){if(!S.live)return;for(const q of live.o){if(q.type==='airfield'||/respawn/.test(q.type)||!q.foe&&q.type!=='aircraft')continue;const x=X(q.x),y=Z(q.z),c=q.me?'#fff':q.foe?'#ff4a3d':'#5fc0ff';
    if(q.me&&live.tas>200&&live.hd!=null){const d=live.tas/3.6*30;cx.strokeStyle='#ffffffaa';cx.lineWidth=1.6;cx.setLineDash([5,5]);cx.beginPath();cx.moveTo(x,y);cx.lineTo(X(q.x+Math.sin(live.hd)*d),Z(q.z+Math.cos(live.hd)*d));cx.stroke();cx.setLineDash([])}
    if(q.type==='aircraft'){arrow(x,y,Math.atan2(q.dy,q.dx),q.me?15:10,'#0c1216');arrow(x,y,Math.atan2(q.dy,q.dx),q.me?12:7.5,c)}
    else{cx.fillStyle='#0c1216';cx.fillRect(x-4,y-4,8,8);cx.fillStyle=c;cx.fillRect(x-2.5,y-2.5,5,5)}}}
