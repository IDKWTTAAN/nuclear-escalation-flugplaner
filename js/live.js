'use strict';
/* Live: liest die Schnittstelle, die War Thunder selbst unter localhost:8111 anbietet (Karte, Lage, Kampfprotokoll).
   Alles bleibt im Browser. Gegner erscheinen nur, wenn die Spielkarte sie auch zeigt. */
const API='http://localhost:8111/',HOLD=90e3;
const live={on:0,from:null,pos:null,o:[],t:0,last:0,n:0,err:'',key:'',map:null,first:0,hd:null,tas:0,H:null,gen:null,type:'',names:null,ld:0,lt:0,hist:[],dead:{},parts:{},open:[],seen:new Set(),msg:null,follow:0,
  me:'',vol:.6,mode:'tones',ping:1,poi:null,raw:[],cand:[],near:{}};
try{const s=JSON.parse(localStorage.getItem('nefp-live')||'{}');for(const k of['me','vol','mode','follow','ping','nav','tv'])if(k in s)live[k]=s[k];if(s.warn===false||s.warn===0)live.mode=s.mode||'off'}catch(e){}
live.nav??=/voice|codes/.test(live.mode)?1:0;live.tv??=live.mode==='off'?'off':live.mode==='tones'?'tones':'voice';
const lsave=()=>{try{localStorage.setItem('nefp-live',JSON.stringify({me:live.me,vol:live.vol,mode:live.mode,follow:live.follow,ping:live.ping,nav:live.nav,tv:live.tv}));
  /* solange die Seite des Gegners offen ist, den Stand der anderen Moeglichkeit nicht ueberschreiben */
  if(live.ask){const s=JSON.parse(sessionStorage.getItem('nefp-dead')||'null');if(s&&s.key!==live.key&&Date.now()-s.at<30*60e3&&live.ask.some(q=>[q.id,q.v,q.t].join()===s.key))return}
  sessionStorage.setItem('nefp-dead',JSON.stringify({key:live.key,lt:live.lt,ld:live.ld,at:Date.now(),dead:live.dead,parts:live.parts,esc:live.esc,lk:live.lk,lko:LKS.on,gv:live.gv.map(({h,...m})=>m),gm:live.gm,sh:Object.fromEntries(Object.entries(live.sh).map(([i,{h,...m}])=>[i,m]))}))}catch(e){}};
const num=v=>typeof v==='number'&&isFinite(v),ok=()=>live.last&&Date.now()-live.last<6000;

/* ---------- Hinweise: Ton (sound.js) und Text auf der Karte ---------- */
const COL=[_t('Grüne Zone',"Green zone"),_t('Gelbe Zone',"Yellow zone"),_t('Rote Zone',"Red zone"),_t('Tiefrote Zone',"Deep red zone")],ZK=['','yellow','red','deepred'],hv={at:{}};
/* key/gap: dieselbe Meldung nicht dauernd wiederholen, prio: wichtigere unterbricht */
function say(key,text,{prio=1,gap=20,id=key,x={}}={}){const now=Date.now();if(now-(hv.at[id]||0)<gap*1e3)return false;if(live.msg&&now-live.msg.t<2500&&live.msg.prio>prio)return false;
  hv.at[id]=now;live.msg={text,prio,t:now};hud();if(live.pos||key==='connected'||key==='choose_enemy')alertOut(key,x,prio);return true}
const turnT=(d,h)=>_t(` ${d>0?'Rechts':'Links'} auf Kurs ${HD(Math.round(h/10)*10%360)}.`,` ${d>0?"Right":"Left"} to heading ${HD(Math.round(h/10)*10%360)}.`);

/* ---------- Karte ---------- */
/* Nach dem Abschuss fehlt das eigene Symbol oder steht schon auf einem Startfeld, das Tempo liegt dabei bei 3 bis 4 km/h.
   Unterwegs ist man erst, wenn sich das Flugzeug wirklich bewegt. Ein Sprung auf der Karte beendet das alte Leben */
function alive(me){const L=live.life||={on:0,x:0,z:0,t:0,gone:0},now=Date.now(),tas=live.tas||0;if(!me){if(L.on&&++L.gone>2)died();return null}L.gone=0;
  const dt=Math.max(.4,(now-L.t)/1e3),d=Math.hypot(me.x-L.x,me.z-L.z);if(L.on&&L.t&&d>Math.max(1200,Math.max(tas,300)/3.6*dt*2.5+400))died();
  L.x=me.x;L.z=me.z;L.t=now;if(tas>60)live.tas0=tas;if(!L.on&&tas>30){L.on=1;lkStart(me);L.since=now;live.near={};live.nearOn=0}return L.on?me:null}
function died(){const L={...live.life,low:live.agl!=null&&live.agl<220};L.h=live.agl;live.life.on=0;lkDead(L);agEnd(1);cmDead();live.hist=live.hist.map(q=>({...q,me:null}));Object.assign(live,{here:null,path:null,look:null,agl:null,mv:null,hd:null,nose:null,near:{},nearOn:0,msg:null,from:null,g:null,fu:[],gmax:0});Object.assign(gd,{lv:null,L:[],ev:null,evn:0,adv:null});hud();fell(L)}
function liveIn(o,i){
  if(!i||i.valid===false||!Array.isArray(o)||!Array.isArray(i.map_min)||!Array.isArray(i.map_max)||![...i.map_min,...i.map_max].every(num)){live.o=[];live.pos=null;if(!live.wait)live.wt=Date.now();live.wait=1;live.why=!i||i.valid===false?'info':!Array.isArray(o)?'obj':'map';return}
  live.wait=0;const [x0,z0]=i.map_min,[x1,z1]=i.map_max,wx=x=>x0+x*(x1-x0),wz=y=>z1-y*(z1-z0);if(!(x1>x0&&z1>z0))return;live.half=(x1-x0)/2;
  live.o=o.slice(0,1200).map(q=>{const c=Array.isArray(q['color[]'])?q['color[]'].map(Number):[1,3,5].map(k=>parseInt(String(q.color||'').slice(k,k+2),16)||0),f=num(q.sx)&&num(q.ex),x=f?(q.sx+q.ex)/2:q.x,y=f?(q.sy+q.ey)/2:q.y;if(!num(x)||!num(y)||f&&q.sx===q.ex&&q.sy===q.ey)return null;
    const me=q.icon==='Player';return{type:String(q.type||''),icon:String(q.icon||''),x:wx(x),z:wz(y),...(f?{len:Math.hypot(q.ex-q.sx,q.ey-q.sy)*(x1-x0)}:{}),dx:num(q.dx)?q.dx:0,dy:num(q.dy)?q.dy:0,foe:!me&&c[0]>c[2]+40&&c[0]>c[1]+40,me}}).filter(Boolean);
  const me=alive(live.o.find(q=>q.me));live.pos=me?[me.x,me.z]:null;if(!me)live.o=live.o.filter(q=>!q.me);if(me&&(me.dx||me.dy))live.nose=live.hd=Math.atan2(me.dx,-me.dy);{const M=motion();if(M&&M.v>=60)live.hd=M.hd}
  const now=Date.now(),R=6;live.hist.push({t:live.t0||now,me:live.pos,fr:live.o.filter(q=>q.type==='aircraft'&&!q.foe).map(q=>[q.x,q.z]),rd:live.o.filter(q=>q.foe&&(q.icon==='Radar'||q.icon==='SAM')).map(q=>[q.x,q.z,q.icon])});while(live.hist.length&&now-live.hist[0].t>HOLD)live.hist.shift();
  if(live.follow&&live.pos&&view&&live.map===S.map){view.x=live.pos[0];view.z=live.pos[1]}
  live.pq=pickPoi(live.o.filter(q=>q.type==='point_of_interest'));live.o=live.o.filter(q=>q.type!=='point_of_interest');if(detect())return;nwTracks();fields();unitsIn();shipIn();liveSpots();pingIn();flightsIn();agTrack();nwTeam();nwIn();nwPlan();draw()}
/* Der eigene Punkt von der Spielkarte (Mitteltaste). Es gibt immer nur einen, tot verschwindet er kurz.
   Liegt er hoechstens 500 m neben einem Gegnerziel, wird das zum Auftrag. Sonst fuehrt die Route genau zu ihm */
/* nennt das Spiel kurz den alten und den neuen Punkt zugleich, gilt der neue */
function pickPoi(L){const p=live.poi;if(L.length<2||!p)return L[0]||null;const at=(q,x,z)=>x!=null&&Math.hypot(q.x-x,q.z-z)<150;return L.find(q=>!at(q,p.rx,p.rz)&&!at(q,p.ox,p.oz))||L.find(q=>at(q,p.rx,p.rz))||L[0]}
/* Schnellweg: sobald die Kartenantwort da ist, ohne auf die uebrigen Abfragen zu warten */
function quickPoi(o){const p=live.poi,i=live.info;if(!p||!Array.isArray(o)||!i?.map_min||live.map!==S.map)return;const [x0,z0]=i.map_min,[x1,z1]=i.map_max,L=o.filter(q=>q.type==='point_of_interest'&&num(q.x)&&num(q.y)).map(q=>({x:x0+q.x*(x1-x0),z:z1-q.y*(z1-z0)})),q=pickPoi(L);if(q&&Math.hypot(q.x-p.x,q.z-p.z)>5){p.x=q.x;p.z=q.z;draw()}}
function pingIn(){const q=live.pq,p=live.poi;if(!live.map||live.map!==S.map||!S.p||!loaded[S.map]||nwPing())return;
  if(!q){if(p&&live.pos&&++p.gone>4){dropPing();live.poi=null;if(S.oi==null)refresh()}return}
  /* Markierung sofort nachziehen, die Route erst, wenn der Punkt wirklich woanders liegt */
  if(p&&Math.hypot(p.rx-q.x,p.rz-q.z)<150){p.gone=0;p.x=q.x;p.z=q.z;return}
  dropPing();const n=live.poi={x:q.x,z:q.z,rx:q.x,rz:q.z,ox:p?.rx,oz:p?.rz,gone:0,o:null},t=cfg().team,L=objs().map((o,i)=>({o,i,d:Math.hypot(o.x-q.x,o.z-q.z)})).filter(a=>a.d<1200&&!S.dead.includes(a.i)).sort((a,b)=>a.d-b.d+(/^(cover|spaa)$/.test(a.o.k)-/^(cover|spaa)$/.test(b.o.k))*1500),h=L.find(a=>a.o.t!==t&&a.d<500);
  if(live.ping){let oi=h?.i;if(!h){const s={k:'base',way:1,t:3-t,i:1,me:1,ping:1,x:Math.round(q.x),z:Math.round(q.z),e:D.eras.map(()=>D.comps.findIndex(c=>!c.length))};S.spots=[...S.spots,s];oi=objs().indexOf(s)}if(oi!=null){S.oi=oi;S.force=null;S.role=null;closeTip();refresh()}}
  n.n=h?oname(h.o):L[0]&&L[0].d<500?oname(L[0].o):'';if(live.pos&&live.mode!=='tones')alertOut('point',at(n),1);hud()}
function dropPing(){if(!S.spots.some(o=>o.ping))return;const cur=S.oi!=null?objs()[S.oi]:null;S.spots=S.spots.filter(o=>!o.ping);const j=cur?objs().indexOf(cur):-1;S.oi=j<0?null:j}
const pingT=()=>{const p=live.poi;if(!p||!live.pos||live.hd==null)return'';const d=Math.hypot(p.x-live.pos[0],p.z-live.pos[1]),v=live.tas/3.6,s=v>60?Math.round(d/v):null;
  return _t(`Dein Punkt${p.n?` (${p.n})`:''}: ${clockT(p.x,p.z)} Uhr, Kurs ${HD(Math.round(((Math.atan2(p.x-live.pos[0],p.z-live.pos[1])/rad+360)%360)/5)*5%360)}, ${km(d)}${s==null?'':s<100?`, ${s} s`:`, ${Math.round(s/60)} min`}`,`Your point${p.n?` (${p.n})`:''}: ${clockT(p.x,p.z)} o'clock, heading ${HD(Math.round(((Math.atan2(p.x-live.pos[0],p.z-live.pos[1])/rad+360)%360)/5)*5%360)}, ${km(d)}${s==null?'':s<100?`, ${s} s`:`, ${Math.round(s/60)} min`}`)};
/* Karte und Seite an Flugfeldern und Depots erkennen. Weil es jede Karte auch gespiegelt gibt, passen immer zwei Lagen:
   Welche SAMs der Gegner hat, verraten dann eigene Schiffe und Radare. Reicht das nicht, fragt die Seite einmal nach. */
const SHIP=/^Missile/;
function misfit(id,v,t,e){const I=live.names?.icons;if(!I)return 0;const ex={},ob={};for(const o of D.maps[id].v[v])if(o.t===t&&(o.k==='ship'||['sam_s','sam_l','ewr'].includes(o.k)))for(const [u,n] of D.comps[o.e[e]]||[]){const k=I[u];if(k&&(SHIP.test(k)||k==='Radar'))ex[k]=(ex[k]||0)+n}
  for(const q of live.o)if(!q.foe&&q.type==='ground_model'&&(SHIP.test(q.icon)||q.icon==='Radar'))ob[q.icon]=(ob[q.icon]||0)+1;
  let p=0;for(const k in ob){const d=ob[k]-(ex[k]||0);if(d>0)p+=d*(SHIP.test(k)?4:1)}for(const k in ex)p+=Math.max(0,ex[k]-(ob[k]||0))*.1;return p}
const fitEra=(id,v,t)=>Math.min(...(S.p?erasFor(P[S.p].br):D.eras.map((_,i)=>i)).map(e=>misfit(id,v,t,e)));
/* Als airfield meldet das Spiel auch Traeger, Hubschrauberplaetze und kurze Pisten. Echte Flugfelder sind laenger als 1 km */
const BIG=q=>q.type==='airfield'&&q.len>1000;
function detect(){if(live.map&&live.half&&Math.abs(D.maps[live.map].half-live.half)>=4000)live.map=null;const f=live.o.filter(BIG);if(f.length<2)return 0;let c=[];
  for(const id in D.maps)if(!live.half||Math.abs(D.maps[id].half-live.half)<4000)for(const v of['a','b'])for(const t of[1,2]){const A=D.maps[id].v[v].filter(o=>o.rw);let n=0;for(const q of f)if(A.some(o=>((o.t0??o.t)!==t)===q.foe&&Math.hypot(o.x-q.x,o.z-q.z)<2500))n++;if(n>=2&&n>=f.length*.6)c.push({n,id,v,t})}
  const mx=Math.max(0,...c.map(q=>q.n));c=c.filter(q=>q.n===mx);live.map=c.length?c[0].id:null;if(!c.length)return 0;
  const isCur=q=>q.id===S.map&&q.v===cfg().variant&&q.t===cfg().team,place=c[0].id+[...f].filter(q=>!q.foe).length;
  if(live.known&&live.known.id===c[0].id&&c.some(q=>q.v===live.known.v&&q.t===live.known.t))c=c.filter(q=>q.v===live.known.v&&q.t===live.known.t);
  else{live.known=null;if(c.length>1){c.forEach(q=>q.p=fitEra(q.id,q.v,q.t));c.sort((a,b)=>a.p-b.p||isCur(b)-isCur(a));if(c[1].p-c[0].p>=3)live.known=c[0];else c.sort((a,b)=>isCur(b)-isCur(a))}else live.known=c[0]}
  live.ask=live.known?null:c;const b=c[0],k=[b.id,b.v,b.t].join(),same=isCur(b);if(live.key===k&&same)return 0;
  const fresh=live.key!==k;live.key=k;if(fresh){aaClear();live.dead={};live.parts={};live.open=[];unmove();restore(k)}
  if(same){if(fresh)syncDead();return 0}
  S.map=b.id;S.foe=b.t===2?'ost':'west';const mn=D.maps[b.id].v[b.v].find(o=>o.k==='main'&&o.t===b.t),sd=sideList();S.side=Math.hypot(mn.x-sd[0].x,mn.z-sd[0].z)<5000?0:1;
  S.oi=null;S.spots=[];live.poi=null;S.spawn=null;S.force=null;view=null;S.dead=Object.keys(live.dead).map(Number);closeTip();if(S.p)refresh();return 1}
/* Zerstoerte Flugfelder verschwinden aus der Karte des Spiels, egal wer sie zerstoert hat. Eroberte Flugfelder und Depots wechseln die Farbe.
   Alles gilt erst nach drei gleichen Abfragen. Eigene Traeger stehen als kurze Bahn auf ihrer Route, daraus kommt ihre wirkliche Position.
   o.t0 merkt sich den Besitzer vom Matchbeginn, S.mv geht als {Ziel:[x,z,Team]} an den Rechner */
const AF=o=>o.k==='airfield'||o.k==='main',DEP=o=>['fuel','ammo','base'].includes(o.k),t0=o=>o.t0??o.t;
function unmove(){for(const m in D.maps)for(const v in D.maps[m].v)for(const o of D.maps[m].v[v]){if(o.t0!=null){o.t=o.t0;delete o.t0}if(o.k==='ship'&&o.p){o.x=o.p[0][0];o.z=o.p[0][1]}gvReset(o)}S.mv=null;live.miss={};live.fOn=live.fn=0;live.esc=null}
function fields(){if(!live.map||live.map!==S.map||!S.p)return;const O=objs(),t=cfg().team,F=live.o.filter(BIG),miss=live.miss||={};if(!F.length)return;
  const near=(L,o,r)=>L.filter(q=>Math.hypot(q.x-o.x,q.z-o.z)<r);if(!O.some(o=>AF(o)&&near(F,o,2500).some(q=>q.foe===(t0(o)!==t))))return;
  const SL=live.o.filter(q=>/Storage$/.test(q.icon)),st3=(k,v)=>{const m=miss[k];if(!m||m[0]!==v){miss[k]=[v,1];return false}return++m[1]===3},mv={};let ch=0;
  const strips=live.o.filter(q=>q.type==='airfield'&&!q.foe&&q.len>100&&q.len<=1000);
  O.forEach((o,i)=>{const foe0=t0(o)!==t;
    if(AF(o)){const L=near(F,o,2500),up=L.some(q=>q.foe===foe0),flip=!up&&L.length&&o.k!=='main',v=up?'up':flip?'flip':'weg';if(!st3(i,v))return;
      if(v==='weg'){if(live.dead[i])return;live.dead[i]={at:Date.now(),back:null,sure:1,af:1};if(S.spawn===i)S.spawn=null;if(live.fOn)say('target_down',_t(`${o.t===t?'Eigenes ':''}${oname(o)} zerstört.`,`${o.t===t?"Friendly ":''}${oname(o)} destroyed.`),{gap:2,id:'down'+i,x:{v:o.t===t?'lost':'down'}});syncDead();return}
      if(live.dead[i]?.af)revive(i,1);own2(o,i,flip?3-t0(o):t0(o))}
    else if(DEP(o)){const L=near(SL,o,1300);let v='';if(foe0)v=L.some(q=>!q.foe)||near(strips,o,900).length?'flip':L.length?'up':'';else v=L.some(q=>q.foe)&&!L.some(q=>!q.foe)?'flip':L.some(q=>!q.foe)?'up':'';if(v&&st3(i,v))own2(o,i,v==='flip'?3-t0(o):t0(o))}});
  function own2(o,i,to){if(o.t===to)return;o.t0??=o.t;o.t=to;ch=1;if(S.spawn===i)S.spawn=null;if(live.fOn)say('site_back',`${oname(o)} ${to===t?_t('gehört jetzt euch',"is now yours"):_t('hat der Gegner erobert',"was captured by the enemy")}.`,{gap:2,id:'own'+i,x:{v:to===t?'won':'gone'}})}
  if((live.fn=(live.fn||0)+1)>4)live.fOn=1;
  const seg=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],u=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p.x-a[0]-u*dx,p.z-a[1]-u*dz)};
  for(const q of live.o){if(q.type!=='airfield'||q.foe||!(q.len>150&&q.len<480))continue;let b=null;O.forEach((o,i)=>{if(o.c!=='aircraftcarrier'||o.t!==t||mv[i])return;const d=Math.min(...o.p.map((a,j)=>seg(q,a,o.p[(j+1)%o.p.length])));if(d<3000&&(!b||d<b.d))b={i,d}});if(b)mv[b.i]=[Math.round(q.x),Math.round(q.z)]}
  for(const i in mv){const o=O[i],p=S.mv?.[i];o.x=mv[i][0];o.z=mv[i][1];if(p&&Math.hypot(p[0]-o.x,p[1]-o.z)<4000)mv[i]=p;else if(P[S.p].cv)ch=1}
  O.forEach((o,i)=>{if(o.t0!=null&&o.t!==o.t0)mv[i]=[o.x,o.z,o.t]});{const s=shMv();for(const i in s)mv[i]??=s[i]}S.mv=Object.keys(mv).length?mv:null;
  if(ch){if(S.oi!=null&&O[S.oi]?.t===t)S.oi=null;clearTimeout(live.rf);live.rf=setTimeout(()=>refresh(1),300)}}

/* ---------- Eskalationsstufe ----------
   Das Spiel zaehlt die Punkte beider Teams zusammen, die Stufen beginnen bei 2500, 6000 und 15000 (nuclearEscalationStage1 bis 3).
   Der Stand steht nicht in der Schnittstelle. Er wird aus dem Protokoll mitgezaehlt: Radar 100, Werfer und Lager 30, uebrige Einheiten 20, Flugfeld 1000 */
const ESC=[0,2500,6000,15000],RATE=3.5; // RATE: Punkte je Sekunde fuer die Zeit vor dem Verbinden
function tally(q){const E=live.esc||={pts:0,mx:0,t0:null,miss:0,off:0,lv:0};if(!num(q.id)||q.id<=E.mx)return;E.mx=q.id;if(num(q.time)&&E.t0==null){E.t0=q.time;E.miss=q.id<20?0:q.time}
  const m=String(q.msg||'').replace(/\u200b/g,'').replace(/\t/g,' ').trim(),N=live.names;if(!N)return;const v=N.verbs.find(v=>m.includes(' '+v+' '));if(!v)return;const what=m.slice(m.indexOf(' '+v+' ')+v.length+2).trim();
  if(!what||/\)$/.test(what)&&!N.names[what]||/^\d+mm|weapons\/|\/short|^[a-z0-9_]+$/.test(what))return;const u=(parse(m)?.units||[])[0]||'';
  E.pts+=u[0]==='#'?30:/sam_radar|_fcs/.test(u)?100:/launcher/.test(u)?30:/carrier|destroyer|cruiser|frigate|mpk|ashville/.test(u)?0:20}
function escNow(){const E=live.esc;if(!E||E.t0==null)return null;const span=Math.max(0,live.lt-E.t0),rate=span>300?Math.min(8,Math.max(1,E.pts/span)):RATE,O=objs();let ex=0;for(const i in live.dead)if(live.dead[i].af)ex+=1000;O.forEach(o=>{if(o.t0!=null&&o.t!==o.t0)ex+=AF(o)?500:200});
  const p=Math.round(E.pts+E.miss*rate+ex+E.off);let lv=ESC.filter(q=>p>=q).length-1;lv=Math.max(lv,0);return{p,lv,exact:!E.miss&&!E.off,raw:p-E.off}}
function phase(){const e=escNow();if(!e||!S.p)return;const E=live.esc;if(!E.man&&e.lv<E.lv)e.lv=E.lv;E.man=0;if(e.lv!==E.lv){const up=e.lv>E.lv;E.lv=e.lv;lsave();if(up&&live.fOn)say('site_back',_t(`Eskalationsstufe ${e.lv} von 3.`,`Escalation level ${e.lv} of 3.`),{gap:5,id:'esc',x:{v:'esc'}})}
  const ph=[0,1,2,2][e.lv];if(ph!==S.phase){S.phase=ph;save();drawBar();clearTimeout(live.rf);live.rf=setTimeout(()=>refresh(1),300)}}
/* Stufe aus dem Spiel uebernehmen: verschiebt die Schaetzung an den Anfang bzw. das Ende dieser Stufe */
function setEsc(l){const e=escNow();if(!e)return;const E=live.esc,lo=ESC[l],hi=(ESC[l+1]??18000)-1;E.off=Math.max(lo,Math.min(hi,e.raw))-e.raw;E.lv=l;E.man=1;phase();liveSig='';liveBox()}
function escBox(){const e=escNow();if(!e)return null;const l=live.esc.lv,nx=ESC[l+1];return el('div',{class:'esc'},el('h4',{},_t(`Eskalationsstufe ${l} von 3`,`Escalation level ${l} of 3`)),el('p',{class:'mu'},_t(`${e.exact?'Mitgezählt':'Geschätzt'}: ${e.exact?'':'etwa '}${nf(Math.round(e.p/50)*50)} Punkte beider Teams${nx?`, Stufe ${l+1} ab ${nf(nx)}`:''}. Steht im Spiel etwas anderes, tipp die richtige Stufe an.`,`${e.exact?"Counted":"Estimated"}: ${e.exact?'':"about "}${nf(Math.round(e.p/50)*50)} points by both teams${nx?`, level ${l+1} from ${nf(nx)}`:''}. If the game shows something else, tap the correct level.`)),
  el('div',{class:'seg'},[0,1,2,3].map(q=>el('button',{type:'button','aria-pressed':String(q===l),on:{click:()=>setEsc(q)}},_t('Stufe ',"Level ")+q))))}
function setFoe(q){live.known=q;live.ask=null;live.hist=[];live.ld=0;live.lt=0;detect();liveBox()}
function restore(k){try{const s=JSON.parse(sessionStorage.getItem('nefp-dead')||'null');if(s&&s.key===k&&Date.now()-s.at<30*60e3){live.dead=s.dead||{};live.parts=s.parts||{};live.ld=s.ld||0;live.lt=s.lt||0;live.esc=s.esc||null;live.lk=s.lk||[];LKS.on=s.lko||null;live.gv=(s.gv||[]).map(m=>({...m,vis:0,tv:0}));gvId=Math.max(0,...live.gv.map(m=>m.id));live.gm=s.gm||{};live.sh=s.sh||{};for(const i in live.sh)live.sh[i].vis=0}}catch(e){}}
/* Einzelne Fahrzeuge zu Zielen buendeln. Was schon auf der Karte steht, bleibt weg */
const LK=q=>q.type!=='ground_model'?null:/^(SAM|SPAA|AirDefence|Airdefence)$/i.test(q.icon)?'spaa':/^Missile|Carrier|Cruiser|Frigate|^Destroyer|Battleship|Boat|^Ship/i.test(q.icon)?'ship':/Tank$|^IFV|^APC|TankDestroyer|Tracked|^SPG/i.test(q.icon)?'column':/Wheeled|Truck/i.test(q.icon)?'convoy':null;
function liveSpots(){if(!loaded[S.map]||busy||!live.map||!S.p||Date.now()-live.t<8000)return;live.t=Date.now();const t=cfg().team,B=D.maps[S.map].v[cfg().variant],cl=[],G=k=>k==='ship'?k:'',gvK=k=>k==='convoy'||k==='spaa'?k:k==='radar'?'spaa':'column';
  for(const q of[...live.gv.filter(m=>m.hs==null).map(m=>{const[x,z]=gvPos(m);return{x,z,id:m.id,gk:gvK(m.k),aa:m.k==='spaa'}}),...live.o.filter(q=>q.foe&&!q.sh&&LK(q)==='ship')]){const k=q.gk||'ship';
    let c=cl.find(c=>G(c.k)===G(k)&&Math.hypot(c.x-q.x,c.z-q.z)<2000);if(!c)cl.push(c={x:q.x,z:q.z,n:0,ks:{},ids:[]});if(q.id)c.ids.push(q.id);if(q.aa)c.aa=1;c.x=(c.x*c.n+q.x)/(c.n+1);c.z=(c.z*c.n+q.z)/(c.n+1);c.n++;c.ks[k]=(c.ks[k]||0)+1;c.k=Object.entries(c.ks).sort((a,b)=>(a[0]==='spaa')-(b[0]==='spaa')||b[1]-a[1])[0][0]}
  const old=S.spots.filter(o=>o.live),nw=cl.sort((a,b)=>(b.aa||0)-(a.aa||0)||b.n-a.n).slice(0,45),mv=Math.hypot((live.pos?.[0]??0)-(live.from?.[0]??0),(live.pos?.[1]??0)-(live.from?.[1]??0));
  const same=old.length===nw.length&&nw.every(c=>old.some(o=>o.k===c.k&&(c.k==='ship'||o.n===c.n)&&Math.hypot(o.x-c.x,o.z-c.z)<900));
  if(same&&!(S.here&&mv>6000)&&live.first)return;live.first=1;
  const ag=agOn(),cur=S.oi!=null?objs()[S.oi]:null,man=S.spots.filter(o=>!o.live),none=D.comps.findIndex(c=>!c.length);live.from=live.pos;
  const like=k=>k==='spaa'?B.find(o=>o.k==='cover'&&o.t!==t):k==='ship'?[...B,...Object.values(D.maps).flatMap(m=>m.v.a)].find(o=>o.k==='ship'&&o.t!==t&&o.c==='frigate'):null;
  S.spots=[...man,...nw.map(c=>({k:c.k,t:3-t,i:1,me:1,live:1,n:c.n,...(c.ids.length?{ids:c.ids}:{}),x:Math.round(c.x),z:Math.round(c.z),e:like(c.aa?'spaa':c.k)?.e||D.eras.map(()=>none)}))];
  if(cur&&cur.live){const j=S.spots.map((o,i)=>[o,i]).filter(([o])=>o.live&&o.k===cur.k).sort((a,b)=>Math.hypot(a[0].x-cur.x,a[0].z-cur.z)-Math.hypot(b[0].x-cur.x,b[0].z-cur.z))[0];S.oi=j&&Math.hypot(j[0].x-cur.x,j[0].z-cur.z)<6000?baseN()+j[1]:null}
  else if(cur&&cur.me)S.oi=baseN()+S.spots.indexOf(cur);
  if(ag&&S.oi!=null)S.ag.oi=S.oi;
  if(typeof openTip==='number'&&openTip>=baseN())closeTip();refresh(1)}

/* ---------- Abschuesse aus dem Kampfprotokoll ----------
   Das Protokoll nennt Einheit und Schuetze, aber keinen Ort. Der wird aus eigener Position, Flugspuren des Teams und verschwundenen Radarsymbolen bestimmt. */
const ACQ=/cwar|p_12$|9s18|aew/,TELAR=/9a310|buk_m3_launcher/;
/* Wiederkehr in Sekunden: Fruehwarnradar 900, Depots 900, Flak an Depots und SAMs 720. SAM-Stellungen und Schiffe haben keinen Zeitgeber */
const BACK={ewr:900,fuel:900,ammo:900,base:900,cover:720};
const unitsAt=(o,e=S.era)=>o.k==='fuel'||o.k==='ammo'||o.k==='base'?[['#'+o.k,1]]:D.comps[o.e[e]]||[];
function parse(msg,K=live.nk,N=live.names?.names){if(!N)return null;const m=msg.replace(/\u200b/g,'').replace(/\t/g,' ').replace(/\.$/,'');for(const n of K){if(!m.endsWith(n))continue;const pre=m.slice(0,-n.length).trimEnd(),v=live.names.verbs.find(v=>pre.endsWith(v));if(v)return{units:N[n],name:n,by:pre.slice(0,-v.length).trim()}}return null}
/* Welche Einheiten muessen weg sein, damit die Stellung nicht mehr schiesst */
function need(o){const U=unitsAt(o);if(o.k==='sam_s'||o.k==='sam_l'){const tel=U.filter(([u])=>TELAR.test(u));if(tel.length)return tel;const r=U.filter(([u])=>/radar|fcs/.test(u)&&(!ACQ.test(u)));return r.length?r:U}return U}
function guess(k,mine,now){const O=objs(),t=cfg().team,h=live.hist,rec=h.filter(q=>now-q.t<75e3),cur=h[h.length-1];
  const c=[];O.forEach((o,i)=>{if(o.t===t||o.me||S.dead.includes(i)||!unitsAt(o).some(([u])=>k.units.includes(u)))return;const P=o.p||[[o.x,o.z]],dd=(a)=>Math.min(...P.map(p=>Math.hypot(p[0]-a[0],p[1]-a[1])));
    let d=1e9;for(const q of rec){if(mine){if(q.me)d=Math.min(d,dd(q.me))}else for(const f of q.fr)d=Math.min(d,dd(f))}
    const was=rec.some(q=>q.rd.some(r=>dd(r)<1500&&(r[2]==='Radar'||o.k!=='ewr'))),is=cur&&cur.rd.some(r=>dd(r)<1500&&r[2]==='Radar');
    if(was&&!is)d*=.25;c.push({oi:i,d})});return c.sort((a,b)=>a.d-b.d)}
/* Erst schauen, ob ein passendes Symbol verschwunden ist (units.js), sonst ueber Entfernungen */
function onKill(k,now,hist){if(hist)return onKill2(k,now,hist);const mine=!!live.me&&k.by.includes(live.me);if(mine){const c=guess(k,mine,now)[0];if(c&&c.d<6e4)agHit(c.oi)}gvKill(k,now,mine,w=>{if(w!=='frei')onKill2(k,now,hist)})}
function onKill2(k,now,hist){const mine=!!live.me&&k.by.includes(live.me),big=k.units.some(u=>/^#|sam_|samp_t|chusam|buk_m3|aew/.test(u)||objs().some(o=>o.k==='ship'&&unitsAt(o).some(([q])=>q===u)));
  const c=guess(k,mine,now);if(!c.length)return;
  if(!big){if(mine&&c[0].d<9000)hit(c[0].oi,k,now,1);return}
  // Ohne Flugspur (vor dem Verbinden) zaehlt nur, was eindeutig ist
  const one=c.length===1,near=!hist&&c[0].d<(mine?9e4:15e3)&&(c.length<2||c[1].d>c[0].d*(mine?1.35:2)+(mine?3000:9000));
  /* Bei Abschuessen anderer reicht die Entfernung nicht als Beweis: die Stellung bleibt stehen und bekommt ein Fragezeichen */
  if(one||near&&mine)hit(c[0].oi,k,now,one||mine?1:0);
  else{const o=objs()[c[0].oi],nd=need(o);if(o.k.startsWith('sam')&&!nd.some(([u])=>k.units.includes(u)))return;
    const sig=k.name;let q=live.open.find(q=>q.name===sig);if(!q)live.open.push(q={name:sig,k,n:0,t:now,cand:[]});q.n++;q.t=now;q.nr=near?1:0;q.cand=c.slice(0,6).map(x=>x.oi)}}
function hit(oi,k,now,sure){const o=objs()[oi],P=live.parts[oi]||={},nd=need(o);P[k.name]=(P[k.name]||0)+1;
  // je Name zaehlen, weil z. B. beide S-300-Radare gleich heissen
  const by={};for(const [u,n] of unitsAt(o)){const nm=Object.keys(P).find(q=>live.names.names[q]?.includes(u))||u;(by[nm]||={n:0,req:0}).n+=n;if(nd.some(([v])=>v===u))by[nm].req=1}
  /* ohne Feuerleitradar oder ohne einen einzigen Werfer schiesst sie nicht mehr */
  const W=Object.entries(by).filter(([nm])=>unitsAt(o).some(([u])=>/launcher/.test(u)&&(u===nm||live.names.names[nm]?.includes(u)))),offL=o.k.startsWith('sam')&&W.length&&W.every(([nm,b])=>(P[nm]||0)>=b.n);
  if(offL||Object.entries(by).every(([nm,b])=>!b.req||(P[nm]||0)>=b.n))setDead(oi,now,sure)}
function setDead(oi,now,sure){if(S.dead.includes(oi))return;const o=objs()[oi],s=BACK[o.k];live.dead[oi]={at:now,back:s?now+s*1e3:null,sure};delete live.parts[oi];if(o.k!=='ship')gvGone(oi);if(GV_MOV.includes(o.k))gvReset(o,oi);if(['sam_s','sam_l','ship'].includes(o.k)&&Date.now()-now<15e3)say('target_down',_t(`${oname(o)} zerstört. Karte angepasst.`,`${oname(o)} destroyed. Map updated.`),{gap:2,id:'down'+oi});syncDead()}
function syncDead(){S.dead=[...new Set([...S.dead,...Object.keys(live.dead).map(Number)])];lsave();if(S.p){clearTimeout(live.rf);live.rf=setTimeout(()=>refresh(1),300)}}
function revive(oi,voice){const o=objs()[oi];delete live.dead[oi];delete live.parts[oi];S.dead=S.dead.filter(x=>x!==oi);if(voice&&o)say('site_back',_t(`${oname(o)} steht wieder.`,`${oname(o)} is back up.`),{gap:5,id:'back'+oi});lsave();clearTimeout(live.rf);live.rf=setTimeout(()=>refresh(1),300)}
/* von app.js bei jedem Klick auf zerstoert / steht wieder */
function liveKill(i,isDead){if(!live.on)return;if(isDead){const s=BACK[objs()[i]?.k];live.dead[i]={at:Date.now(),back:s?Date.now()+s*1e3:null,sure:1,man:1};const U=unitsAt(objs()[i]);live.open=live.open.filter(q=>!q.cand.includes(i)||(q.n-=U.filter(([u])=>q.k.units.includes(u)).reduce((a,[,n])=>a+n,0)||1)>0)}else{delete live.dead[i];delete live.parts[i]}lsave()}
function timers(){if(Object.keys(live.dead).some(i=>!S.dead.includes(+i)))syncDead();const now=Date.now(),cur=live.hist[live.hist.length-1];for(const i in live.dead){const q=live.dead[i],o=objs()[i];if(!o)continue;if(q.back&&now>q.back)revive(+i,o.k==='ewr');
    // Radarsymbol wieder sichtbar: Zuordnung war falsch
    else if(!q.sure&&now-q.at>25e3&&cur?.rd.some(r=>r[2]==='Radar'&&Math.hypot(r[0]-o.x,r[1]-o.z)<1200))revive(+i,1)}
  live.open=live.open.filter(q=>now-q.t<12*60e3)}
function onLog(L){const now=Date.now(),hist=!live.ld,lastT=L.length?L[L.length-1].time:0,ks=[];
  for(const q of L){if(!num(q.id))continue;if(!hist)q.at=now;live.raw.push(q);if(live.raw.length>1500)live.raw.splice(0,300);scoreMsg(q);if(num(q.time)&&q.time<live.lt-30){ks.length=0;if(!hist){live.known=null;aaClear();live.dead={};live.parts={};live.open=[];unmove();S.dead=[];S.spots=[];live.poi=null}live.seen.clear();live.esc=null;live.mid=now;live.fellId=0}live.ld=Math.max(live.ld,q.id);tally(q);if(!hist)nwLog(String(q.msg||''));if(num(q.time))live.lt=q.time;const k=parse(String(q.msg||''));if(k){ks.push([k,now-(num(q.time)?(lastT-q.time)*1e3:0)]);k.units.forEach(u=>live.seen.add(u))}else if(!hist)gvLog(String(q.msg||''),now)
    const pl=String(q.msg||'').match(/^(.*?) \(([^()]*)\)/);if(pl&&P[live.type]&&[P[live.type].n,P[live.type].n0].includes(pl[2].replace(/^[^\w]+/,''))){const n=pl[1].trim();if(!live.cand.includes(n)){live.cand.unshift(n);live.cand.length=Math.min(6,live.cand.length)}}}
  if(!live.map||!S.p)return;if(live.ask&&live.me)for(const [k] of ks)if(k.by.includes(live.me)){const w=live.ask.filter(q=>D.maps[q.id].v[q.v].some(o=>o.t!==q.t&&!['strong'].includes(o.k)&&D.comps[o.e[S.era]]?.some(([u])=>k.units.includes(u))));if(w.length===1){setFoe(w[0]);return}}if(hist||ks.length)guessEra();for(const [k,t] of ks)onKill(k,t,hist)}
/* Match-BR aus den gemeldeten Einheiten ableiten */
function guessEra(){const E0=erasFor(P[S.p].br),c_=cfg(),mf=E0.map(e=>misfit(S.map,c_.variant,c_.team,e)),mn=Math.min(...mf),E=E0.filter((e,i)=>mf[i]<mn+2),B=D.maps[S.map].v[cfg().variant];let b=null;for(const e of E){const U=new Set(B.flatMap(o=>(D.comps[o.e[e]]||[]).map(c=>c[0])));let n=0;live.seen.forEach(u=>{if(U.has(u))n++});if(!b||n>b.n||n===b.n&&e===S.era)b={e,n}}if(b&&(b.n>1||!E.includes(S.era))&&b.e!==S.era){S.era=b.e;clearTimeout(live.rf);live.rf=setTimeout(()=>refresh(1),300)}}

/* ---------- Waechter: Gefahr hier und voraus, Hoehe, Gegnerjaeger ---------- */
/* ev: naechster Eintritt in eine Gefahrenzone {l,at,who,top}, adv: Rat {d,hd,low} */
const gd={lv:null,L:[],b:0,ev:null,evn:0,adv:null,wt:0};
const rad=Math.PI/180,norm_=a=>Math.atan2(Math.sin(a),Math.cos(a));
/* Flugbahn aus den letzten Positionen. Die Nase zeigt im Kurvenflug bis zu 25 Grad daneben */
function motion(){const now=Date.now(),h=live.hist.filter(q=>q.me&&now-q.t<4200).filter((q,i,A)=>!i||q.me[0]!==A[i-1].me[0]||q.me[1]!==A[i-1].me[1]);if(h.length<3)return live.hd==null?null:{hd:live.hd,w:0,v:live.tas/3.6};
  const z=h[h.length-1],a=h.filter(q=>z.t-q.t>=1100).pop()||h[0],b=h.find(q=>a.t-q.t<=1700),v=(p,q)=>[(q.me[0]-p.me[0])/(q.t-p.t)*1e3,(q.me[1]-p.me[1])/(q.t-p.t)*1e3],[x,y]=v(a,z),sp=Math.hypot(x,y);if(sp<50)return{hd:live.hd,w:0,v:sp};
  let hd=Math.atan2(x,y),w=0;if(b&&b!==a){const[p,q]=v(b,a);w=norm_(hd-Math.atan2(p,q))/((z.t-b.t)/2e3);w=Math.abs(w)<.012?0:Math.max(-.2,Math.min(.2,w))}
  return{hd:hd+w*(z.t-a.t)/2e3,w,v:sp}}
/* Punkte der Bahn je Sekunde: Kurve klingt aus, oder gezielt um d Grad drehen */
function track(M,T,step,d=null){const P=[];let[x,z]=live.pos,h=M.hd,left=d==null?0:d*rad;const tr=Math.min(.2,46/Math.max(120,M.v)),dt=.5;for(let t=dt;t<=T+.01;t+=dt){if(d==null)h+=M.w*Math.exp(-t/2.2)*dt;else{const q=Math.sign(left)*Math.min(Math.abs(left),tr*dt);h+=q;left-=q}x+=Math.sin(h)*M.v*dt;z+=Math.cos(h)*M.v*dt;if(Math.abs(t/step-Math.round(t/step))<.01)P.push([x,z])}return P}
const clockT=(x,z)=>Math.round((((Math.atan2(x-live.pos[0],z-live.pos[1])-(live.nose??live.hd))*180/Math.PI+720)%360)/30)||12;
/* Neues in der Naehe: Symbol, das vorher nirgends in Reichweite einer Bewegung stand */
function fresh(){const now=Date.now(),A=live.near,first=!live.nearOn;live.nearOn=1;let hit=null;for(const q of live.o){if(!q.foe)continue;const air=q.type==='aircraft',k=air?'f':/^(SAM|SPAA)$/i.test(q.icon)?'s':null;if(!k)continue;if(k==='s'&&objs().some(o=>!o.me&&o.t!==cfg().team&&Math.hypot(o.x-q.x,o.z-q.z)<2500))continue;const L=A[k]||=[],R=air?6000:900,p=L.find(p=>Math.hypot(p.x-q.x,p.z-q.z)<R);if(p){p.x=q.x;p.z=q.z;p.t=now;continue}L.push({x:q.x,z:q.z,t:now});if(first||!live.pos)continue;const d=Math.hypot(q.x-live.pos[0],q.z-live.pos[1]);if(d<(air?25000:16000)&&(!hit||d<hit.d))hit={k,d,q}}
  for(const k in A)A[k]=A[k].filter(p=>now-p.t<(k==='f'?20e3:36e5));return hit}
/* Bausteine fuer Ansagen: Richtung und Entfernung, wer schiesst, was zu tun ist */
const at=o=>({clock:clockT(o.x,o.z),km:Math.hypot(o.x-live.pos[0],o.z-live.pos[1])/1e3}),WHO={sam_s:'sam',sam_l:'sam',airfield:'af',main:'af',cover:'sr',spaa:'sr',ship:'ship'};
const byX=b=>{const o=b&&objs()[b[0]];return o?{who:WHO[o.k]||'site',...at(o)}:{}},advX=a=>!a?{}:a.low?{low:a.low}:{turn:a.d,hd:a.hd};
const TURNS=[30,-30,60,-60,90,-90,135,-135,180];
async function guard(){if(live.map!==S.map)return;const nw=live.pos?fresh():null;if(nw&&live.hd!=null)say(nw.k==='f'?'new_fighter':'new_sam',_t(`${nw.k==='f'?'Neuer Gegnerjäger':'Neue Flugabwehr'}: ${km(nw.d)}, ${clockT(nw.q.x,nw.q.z)} Uhr.`,`${nw.k==='f'?"New enemy fighter":"New air defence"}: ${km(nw.d)}, ${clockT(nw.q.x,nw.q.z)} o'clock.`),{prio:3,gap:10,x:at(nw.q)});
  const b=live.pos&&live.o.filter(q=>q.foe&&q.type==='aircraft').map(q=>[Math.hypot(q.x-live.pos[0],q.z-live.pos[1]),q]).sort((a,b)=>a[0]-b[0])[0];
  if(b&&b[0]<12000&&live.hd!=null)say('bandit',_t(`Gegnerjäger ${km(b[0])}, ${clockT(b[1].x,b[1].z)} Uhr.`,`Enemy fighter ${km(b[0])}, ${clockT(b[1].x,b[1].z)} o'clock.`),{gap:30,x:at(b[1])});
  if(gd.b||!live.pos||!S.p||live.map!==S.map||!loaded[S.map]||live.H==null)return;const M=motion();if(!M)return;live.mv=M;if(M.v<60){gd.lv=null;gd.ev=null;live.here=null;live.path=null;return}
  gd.b=1;try{const t0=Date.now(),pos=live.pos,low=live.agl!=null&&live.agl<220,alt=low?[null,Math.max(8,live.agl)]:[live.H,null],A=track(M,40,1),pts=[[...pos,live.H,null],...A.map(p=>[...p,...alt])],n=pts.length;
    for(const d of TURNS)pts.push(...track(M,32,4,d).map(p=>[...p,...alt]));
    const R=await ask('look',{st:st(),p:pts});if(!live.on||live.map!==S.map||!live.pos)return;const H=R[0],F=R.slice(1,n);live.agl=H.agl;live.look=H;live.path=A.map((p,i)=>[...p,F[i].l]);live.topN=Math.min(...F.slice(0,12).map(p=>p.top));
    gd.L.push(H.l);if(gd.L.length>3)gd.L.shift();const lv=[...gd.L].sort((a,b)=>a-b)[gd.L.length>>1];live.here={l:lv,top:H.top,b:H.b};
    /* erster Eintritt, der auch bleibt: mindestens 3 der naechsten 4 Sekunden */
    let e=null;if(lv<2)for(let i=0;i<F.length-3;i++){const q=F.slice(i,i+4);if(F[i].l>=2&&q.filter(p=>p.l>=2).length>=3){const wide=F.slice(i,i+8),w=wide.reduce((a,p)=>p.v>a.v?p:a);e={l:Math.max(...q.map(p=>p.l)),at:t0+(i+.5)*1e3,b:w.b,top:Math.min(...wide.map(p=>p.top))};break}}
    if(e&&gd.ev){gd.evn++;e.said=gd.ev.said;e.near=gd.ev.near;const df=e.at-gd.ev.at;if(Math.abs(df)<3500)e.at=gd.ev.at+df*.45}else if(e){gd.evn=1}else if(gd.ev&&gd.evn>-2&&gd.ev.at>t0+2500){gd.evn=Math.min(0,gd.evn)-1;e=gd.ev}
    gd.ev=e;
    live.bad=TURNS.map((d,i)=>[d,R.slice(n+i*8,n+i*8+8).filter(p=>p.l>=2).length]);
    /* Rat: tiefer, wenn das reicht, sonst die kleinste Kurve, die wirklich hilft */
    const T=lv>=2?H:e;let ad=null;if(T&&(lv>=2||e.at-t0<26e3)){if(T.top>=14&&T.top<5e3&&H.agl>T.top+6)ad={low:Math.max(10,Math.floor(T.top*.85/5)*5)};
      else{const cost=q=>q.reduce((a,p)=>a+[0,.25,1.6,3.4][p.l],0)/q.length,base=cost(F.filter((_,i)=>i%4===3).slice(0,8));let best=null;TURNS.forEach((d,i)=>{const c=cost(R.slice(n+i*8,n+i*8+8))+Math.abs(d)/420-(gd.adv?.d&&Math.sign(gd.adv.d)===Math.sign(d)&&t0-gd.adv.t<9e3?.35:0);if(!best||c<best.c)best={c,d}});
        if(best.c<base-.45)ad={d:best.d,hd:((M.hd/rad+best.d)%360+360)%360}}}
    /* Rat mindestens 5 Sekunden halten, sonst springt der Kurs hin und her */
    const pa=gd.adv;if(pa?.d&&T&&!ad?.low&&t0-pa.t<5e3&&Math.abs(norm_((pa.hd-M.hd/rad)*rad))>12*rad)ad=pa;else if(ad)ad.t=t0;gd.adv=ad;
    const old=gd.lv??0,X=advX(ad),bx=byX(H.b),spoken=q=>{gd.sp=[t0,JSON.stringify(q)]};
    if(lv!==gd.lv){gd.lv=lv;if(lv>old&&lv>=1){const x=lv>=2?{...bx,...(ad?X:{push:1})}:{};beep(ad?.low&&lv>=2&&live.mode==='tones'?'too_high':'enter_'+ZK[lv],lv>=2?3:2,10,x);spoken(X)}else if(old>=2&&lv===0)beep('clear',1,12)}
    if(gd.ev&&gd.evn>=2){const left=gd.ev.at-t0;if(!gd.ev.said&&left<32e3){gd.ev.said=1;beep('ahead_'+ZK[gd.ev.l],2,12,{sec:left/1e3,...byX(gd.ev.b),...X});spoken(X)}else if(!gd.ev.near&&left<11e3){gd.ev.near=1;beep('ahead_'+ZK[gd.ev.l],3,6,{sec:left/1e3,...X});spoken(X)}}
    /* mitten in der Gefahr: neuen Rat ansagen, sobald er sich deutlich aendert */
    if(lv>=2&&ad&&/voice|codes/.test(live.mode)&&t0-(gd.sp?.[0]||0)>7e3){const p=JSON.parse(gd.sp?.[1]||'{}');if(X.low?!p.low||Math.abs(p.low-X.low)>=20:!p.turn||Math.abs(norm_((p.hd-X.hd)*rad))>25*rad||t0-gd.sp[0]>16e3){beep('advice',2,5,X);spoken(X)}}
    draw()}catch(x){console.error(x)}finally{gd.b=0;hud()}}
/* nur Ton, der Text darunter zaehlt selbst mit */
function beep(key,prio,gap,x={}){if(!live.pos)return;const now=Date.now();if(now-(hv.at[key]||0)<gap*1e3)return;hv.at[key]=now;alertOut(key,x,prio)}
const whoT=b=>{const o=b&&objs()[b[0]];return o?_t(`${oname(o)}, ${clockT(o.x,o.z)} Uhr, ${km(Math.hypot(o.x-live.pos[0],o.z-live.pos[1]))}`,`${oname(o)}, ${clockT(o.x,o.z)} o'clock, ${km(Math.hypot(o.x-live.pos[0],o.z-live.pos[1]))}`):''};
const advT=a=>!a?'':a.low?_t(`Runter unter ${a.low} m über Grund`,`Descend below ${a.low} m above ground`):_t(`${a.d>0?'Rechts':'Links'} auf Kurs ${HD(Math.round(a.hd/5)*5%360)}`,`${a.d>0?"Right":"Left"} to heading ${HD(Math.round(a.hd/5)*5%360)}`);
function hud(){const b=$('#hud');if(!b)return;if(!live.on||!ok()||!live.pos||live.map!==S.map){b.hidden=true;return}const h=live.here,now=Date.now(),e=gd.ev&&gd.evn>=1?gd.ev:null,left=e?Math.max(0,Math.ceil((e.at-now)/1e3)):0,m=live.msg&&now-live.msg.t<6000?live.msg.text:'',L=[];
  if(h&&h.l>=2){L.push([advT(gd.adv)||_t('Durchfliegen, nicht geradeaus',"Push through, do not fly straight"),'go']);L.push([whoT(h.b)]);if(h.le)L.push([_t('Hier hat es dich schon erwischt','You were shot down here before')])}else if(h&&e){L.push([_t(`${COL[e.l]} voraus in ${left} s`,`${COL[e.l]} ahead in ${left} s`),'go'+(left<12?' hot':'')]);if(gd.adv)L.push([advT(gd.adv)]);L.push([whoT(e.b)])}
  else if(h)L.push([h.l===1?_t('Radar sieht dich fast, tief bleiben',"Radar almost sees you, stay low"):_t('Voraus frei',"Clear ahead")]);if(m)L.push([m,'msg']);
  if(h&&live.agl!=null)L.push([_t(`${nf(live.agl)} m über Grund${h.top<5e3&&h.top>=16?`, sicher unter ${nf(Math.max(10,Math.floor(h.top*.9/5)*5))} m`:''}`,`${nf(live.agl)} m above ground${h.top<5e3&&h.top>=16?`, safe below ${nf(Math.max(10,Math.floor(h.top*.9/5)*5))} m`:''}`),'mu']);L.push([pingT(),'pg']);if(!nwBusy()){if(h&&h.l>=2||e)L.push(...tmHud());else L.unshift(...tmHud())}{const N=nwHud();if(h&&h.l>=2)L.splice(1,0,...N);else L.unshift(...N)}
  b.hidden=false;b.dataset.l=h?h.l:'';b.replaceChildren(el('b',{},h?COL[h.l]:M_wait()),...L.filter(q=>q[0]).map(([t,c])=>el('span',{class:c||null},t)))}
const M_wait=()=>live.mv&&live.mv.v<60?_t('Am Boden',"On the ground"):_t('Zone wird berechnet',"Calculating zone");

/* ---------- Bordwerte ---------- */
/* fu: Treibstoffverlauf fuer den Verbrauch */
function gauges(s,q){if(!s||s.valid===false){live.g=null;live.fu=[];return}const v=k=>num(s[k])?s[k]:null,eng=[];for(let i=1;i<=8;i++)if(num(s[`throttle ${i}, %`])||num(s[`RPM ${i}`]))eng.push({th:v(`throttle ${i}, %`),rpm:v(`RPM ${i}`),kgf:v(`thrust ${i}, kgs`),oil:v(`oil temp ${i}, C`)});
  const now=Date.now(),f=v('Mfuel, kg'),F=live.fu||=[];if(f!=null){if(F.length&&f>F[F.length-1][1]+20)F.length=0;if(!F.length||now-F[F.length-1][0]>2500)F.push([now,f]);while(F.length&&now-F[0][0]>75e3)F.shift()}
  const a=F[0],z=F[F.length-1],rate=F.length>4&&z[0]-a[0]>15e3?(a[1]-z[1])/((z[0]-a[0])/6e4):null;
  if(!live.life?.on){live.g=null;return}live.g={f,f0:v('Mfuel0, kg'),rate,min:rate>1?f/rate:null,ny:v('Ny'),aoa:v('AoA, deg'),m:v('M'),ias:v('IAS, km/h'),tas:v('TAS, km/h'),vy:v('Vy, m/s'),gear:v('gear, %'),flaps:v('flaps, %'),brake:v('airbrake, %'),eng,fire:q?Object.keys(q).filter(k=>/^weapon\d/.test(k)&&q[k]>.5).length:0};
  live.gmax=Math.max(live.gmax||0,live.g.ny||0);
  if(!live.pos||live.g.min==null)return;const home=homeField();live.home=home;if(home&&live.g.tas>300){const need=home.d/1000/live.g.tas*60;if(live.g.min<need*1.35+1.5)say('fuel',_t(`Treibstoff knapp: ${Math.floor(live.g.min)} min. Heim zu ${oname(home.o)}, ${clockT(home.o.x,home.o.z)} Uhr, ${km(home.d)}.`,`Low fuel: ${Math.floor(live.g.min)} min. Home to ${oname(home.o)}, ${clockT(home.o.x,home.o.z)} o'clock, ${km(home.d)}.`),{prio:2,gap:60,x:at(home.o)})}}
function homeField(){if(!live.pos||live.map!==S.map)return null;const cv=P[S.p]?.cv&&S.mv?Object.keys(S.mv).map(i=>objs()[i]).filter(o=>o?.c):[];return objs().filter((o,i)=>o.t===cfg().team&&!S.dead.includes(i)&&(o.k==='airfield'||o.k==='main')).concat(cv).map(o=>({o,d:Math.hypot(o.x-live.pos[0],o.z-live.pos[1])})).sort((a,b)=>a.d-b.d)[0]||null}

/* ---------- Abfrage ---------- */
async function get(u){const r=await fetch(API+u,{cache:'no-store',signal:AbortSignal.timeout(20000)}),t=await r.text();return t?JSON.parse(t):null}
/* Objektliste auch annehmen, wenn sie verpackt ist: {objects:[...]} oder {"0":{...}} */
const listOf=o=>{if(Array.isArray(o))return o;if(!o||typeof o!=='object')return null;const V=Object.values(o),a=V.find(v=>Array.isArray(v)&&v.some(q=>q&&typeof q==='object'&&'type'in q));if(a)return a;return V.length&&V.every(q=>q&&typeof q==='object'&&'type'in q)?V:null};
/* Gefecht gemeldet, aber keine Objekte: noch einmal einzeln fragen, ohne die anderen Abfragen gleichzeitig. live.got merkt sich, was kam */
async function objAgain(){for(const u of[API+'map_obj.json',API+'map_obj.json?t='+Date.now(),'http://127.0.0.1:8111/map_obj.json']){try{const r=await fetch(u,{cache:'no-store',signal:AbortSignal.timeout(8000)}),t=await r.text();live.got=`${r.status}, ${t.length} Zeichen${t?': '+t.slice(0,90).replace(/\s+/g,' '):''}`;const o=t.trim()?listOf(JSON.parse(t)):null;if(o){live.solo=1;return o}}catch(e){live.got=(live.got||'')+' / '+String(e.message||e).slice(0,60)}await new Promise(r=>setTimeout(r,250))}return null}
/* Fehlerbericht: was das Spiel auf jede Frage antwortet. Ohne Chat und Protokoll, damit keine Spielernamen drinstehen */
async function report(){const L=[`Flight planner ${VER.slice(3)}, ${new Date().toISOString().slice(0,16)}`,navigator.userAgent,`wait ${live.wait}, why ${live.why}, map ${live.map}, err ${live.err}, perm ${live.perm||''}, n ${live.n}, solo ${live.solo}`,`got ${live.got||''}`,...(HG.gpu?[`3D ${HG.gpu}`]:[])];
  for(const u of['map_info.json','map_obj.json','state','indicators','mission.json']){const t0=Date.now();try{const q=await fetch(API+u,{cache:'no-store',signal:AbortSignal.timeout(6000)}),t=await q.text();let e='';if(u==='map_obj.json')try{const o=JSON.parse(t);e=` list ${Array.isArray(o)}, n ${o?.length??Object.keys(o||{}).length}, player ${!!listOf(o)?.some(z=>z.icon==='Player')}`}catch(x){e=' JSON '+x.message}L.push(`${u}: ${q.status}, ${t.length} chars, ${Date.now()-t0} ms${e} | ${t.slice(0,u==='map_info.json'?300:130).replace(/\s+/g,' ')}`)}catch(x){L.push(`${u}: ${x.name} ${x.message}, ${Date.now()-t0} ms`)}}for(const u of['indicators','state'])try{const o=await get(u);L.push(`${u} keys: ${Object.keys(o||{}).join(',').slice(0,1500)}`)}catch(e){}return L.join('\n')}
function repBtn(){const b=el('button',{class:'btn',type:'button',style:'margin-top:10px',on:{click:async()=>{b.textContent=_t('Bericht wird erstellt …','Creating report …');const T=await report();let ok_=0;try{await navigator.clipboard.writeText(T);ok_=1}catch(e){}
    b.textContent=ok_?_t('Kopiert. Jetzt einfügen und schicken','Copied. Paste and send it'):_t('Bitte den Text unten kopieren','Please copy the text below');b.nextSibling?.remove();b.after(el('textarea',{readonly:true,rows:7,style:'width:100%;margin-top:8px;font-size:12px',value:T}))}}},_t('Fehlerbericht kopieren','Copy error report'));return el('div',{},b)}
async function pull(){const N=live.n++,slow=N%4===0,ts=Date.now(),ld0=live.ld;const first=live.solo?await get('map_obj.json').catch(()=>null):undefined;let[o,i,s,h,q]=await Promise.all([(live.solo?Promise.resolve(first):get('map_obj.json')).then(r=>{live.t0=(ts+Date.now())/2;quickPoi(r);return r}),N%10&&live.info&&!live.wait?live.info:get('map_info.json'),get('state').catch(()=>null),slow?get(`hudmsg?lastEvt=0&lastDmg=${live.ld}`).catch(()=>null):null,N%2===0?get('indicators').catch(()=>null):null]);live.info=i;o=listOf(o);if(!o&&i&&i.valid!==false&&live.on)o=await objAgain();
  const was=ok();live.last=Date.now();live.err='';if(!live.on)return;if(!was&&!live.hello){live.hello=1;say('connected',_t('Verbunden.',"Connected."),{gap:60})}
  if(live.ask&&!live.asked){live.asked=1;S.tab='live';if(S.p)drawRight();say('choose_enemy',_t('Welche SAMs hat der Gegner? Bitte rechts wählen.',"Which SAMs does the enemy have? Please choose on the right."),{prio:2,gap:120})}
  live.tas=s&&num(s['TAS, km/h'])?s['TAS, km/h']:0;live.H=s&&num(s['H, m'])?s['H, m']:null;gauges(s,q);
  if(q?.valid&&q.army==='air'&&q.type){const id=planeId(q.type);live.unk=id&&P[id].lo_?'':q.type;q.type=id||q.type}if(q?.valid&&q.army==='air'&&q.type&&q.type!==live.type){live.type=q.type;if(P[q.type]&&!P[q.type].nk&&!own(q.type))toggleOwn(q.type,true);if(P[q.type]?.lo_&&S.p!==q.type){liveIn(o,i);pick(q.type)}}
  liveIn(o,i);if(h&&Array.isArray(h.damage)&&h.damage.length&&live.names&&live.map)ld0===live.ld&&onLog(h.damage);if(slow){timers();phase();learnSpots();lkTick();get(`gamechat?lastId=${live.ch0||0}`).then(L=>{if(Array.isArray(L)&&L.length)live.ch0=Math.max(...L.map(q=>q.id||0));nwChat(L)}).catch(()=>{})}guard();hud()}
let pend=0;async function tick(){if(!live.on||pend)return;if(live.err&&Date.now()<live.retry)return;pend=1;try{await pull()}catch(e){if(!ok()){live.err='zu';live.retry=Date.now()+4000;try{live.perm='';for(const n of['loopback-network','local-network-access','local-network']){const p=await navigator.permissions.query({name:n}).catch(()=>null);if(p){live.perm=p.state;break}}}catch(x){}}}pend=0;liveBox();liveBtn()}
/* Takt aus einem Worker, damit der Browser ihn im Hintergrund nicht drosselt, waehrend das Spiel im Vordergrund ist */
function clock(on){live.wk?.terminate();live.wk=null;if(on){live.wk=new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),500)'])));live.wk.onmessage=()=>{tick();/* ein Fehler in der Anzeige darf die Abfrage nie anhalten */for(const f of[hud,tmTick,guide,ovDraw])try{f()}catch(e){console.error(e)}};navigator.locks?.request('nefp-live',()=>new Promise(r=>live.rel=r)).catch(()=>{})}else live.rel?.()}
async function liveOn(b){if(!!b===!!live.on)return;live.on=b?1:0;S.live=live.on;Object.assign(live,{near:{},nearOn:0,asked:0,known:null,ask:null,first:0,t:0,n:0,mid:null,fell:null,fellId:0,err:'',retry:0,hello:0,key:'',type:'',last:0,ld:0,lt:0,hist:[],life:null,here:null,msg:null,look:null,agl:null,path:null,mv:null,info:null,wait:0,why:'',got:'',unk:'',solo:0,g:null,fu:[],gmax:0,home:null});Object.assign(gd,{lv:null,L:[],ev:null,evn:0,adv:null});
  if(!b){clock(0);live.o=[];live.from=live.pos=live.poi=null;S.here=0;const c=S.oi!=null&&objs()[S.oi]?.live;S.spots=S.spots.filter(o=>!o.live);if(c)S.oi=null;live.dead={};live.open=[];unmove();if(S.p)refresh(1);hud();liveBtn();return}
  sndInit();if(voiceUse())voxLoad();S.tab='live';
  liveBtn();if(S.p){drawBar();refresh(1)}else liveNote();
  if(!live.names)try{live.names=await(await fetch('data/names.json'+VER)).json();live.names.verbs.sort((a,b)=>b.length-a.length);live.nk=Object.keys(live.names.names).sort((a,b)=>b.length-a.length)}catch(e){live.names=null}
  clock(1);tick()}
function liveBtn(){const b=$('#livebtn');if(!b)return;b.setAttribute('aria-pressed',String(!!live.on));b.textContent=!live.on?_t('Live verbinden',"Connect live"):ok()?(live.wait?_t('Live: warte auf Gefecht',"Live: waiting for match"):_t('Live verbunden',"Live connected")):live.err?_t('Live: kein Kontakt',"Live: no contact"):_t('Live: suche Spiel',"Live: looking for game");b.dataset.s=live.on?(ok()?'ok':'no'):'';if(!S.p)liveNote()}
function liveNote(){const n=$('#livenote');if(!n)return;n.hidden=!live.on||!!S.p;if(!n.hidden)if(ok()&&live.wait&&Date.now()-live.wt>25e3){if(!n.querySelector('.fell'))n.replaceChildren(waitHelp());return}if(!n.hidden)n.replaceChildren(...(ok()?[el('p',{},_t('Verbunden. Sobald du im Flugzeug sitzt, öffnet sich dein Einsatz von selbst.',"Connected. As soon as you sit in an aircraft, your mission opens by itself."))]:help()))}
/* verbunden, aber das Spiel meldet kein Gefecht */
function waitHelp(){const w=waitText();w.append(repBtn());return w}
function waitText(){if(live.why==='obj')return el('div',{class:'fell'},el('b',{},_t('Das Spiel meldet ein Gefecht, aber keine Flugzeuge und Ziele','The game reports a match, but no aircraft or targets')),el('ol',{class:'whl'},el('li',{},_t('Steig in ein Flugzeug, falls du noch in der Spawnauswahl bist. Vorher kann die Liste leer sein.','Get into an aircraft if you are still on the spawn screen. The list can be empty before that.')),el('li',{},_t('Schließ andere Tabs und Programme, die auch das Spiel auslesen.','Close other tabs and programs that also read the game.')),el('li',{},_t('Hilft das nicht, starte War Thunder neu.','If that does not help, restart War Thunder.'))),el('p',{class:'mu',style:'overflow-wrap:anywhere'},_t(`Für die Fehlersuche: „obj, ${live.got||'leer'}“.`,`For troubleshooting: “obj, ${(live.got||'empty').replace('Zeichen','characters')}”.`)));return el('div',{class:'fell'},el('b',{},_t('Du bist schon im Gefecht?','Already in a match?')),el('p',{class:'mu'},_t('Dann meldet War Thunder dem Browser kein Gefecht. So findest du heraus, warum:','Then War Thunder is not reporting a match to the browser. To find out why:')),el('ol',{class:'whl'},
  el('li',{},_t('Öffne die eingebaute Karte des Spiels: ','Open the game\'s built-in map: '),el('a',{href:'http://localhost:8111',target:'_blank',rel:'noopener'},'localhost:8111'),_t('. Ist sie dort auch leer, liegt es am Spiel und nicht an dieser Seite.','. If it is empty there too, the cause is the game, not this site.')),
  el('li',{},_t('Schließ War Thunder ganz. Steht im Task-Manager danach noch „aces.exe“, beende es. Ein hängen gebliebenes altes Spiel antwortet sonst anstelle des neuen.','Close War Thunder completely. If “aces.exe” is still in Task Manager afterwards, end it. Otherwise a stuck old game answers instead of the new one.')),
  el('li',{},_t('Starte das Spiel neu, geh ins Gefecht und steig in ein Flugzeug.','Restart the game, join a match and get into an aircraft.'))),el('p',{class:'mu'},_t(`Für die Fehlersuche: „${live.why}${live.why==='obj'&&live.got?', '+live.got:''}“.`,`For troubleshooting: “${live.why}${live.why==='obj'&&live.got?', '+live.got.replace('Zeichen','characters'):''}”.`)))}
function help(){return[el('p',{},live.err?_t('Kein Kontakt zum Spiel.',"No contact with the game."):_t('Suche das laufende Spiel …',"Looking for the running game …")),
  live.perm==='denied'?el('p',{class:'am'},_t('Dein Browser blockiert den Zugriff. Klick links neben der Adresse auf das Symbol und erlaube „Apps auf dem Gerät“ oder „Lokales Netzwerk“. Dann neu laden.',"Your browser is blocking access. Click the icon to the left of the address and allow “Apps on device” or “Local network”. Then reload.")):el('p',{class:'mu'},_t('Fragt der Browser nach Zugriff auf Apps oder Geräte in deinem Netzwerk, klick auf „Zulassen“. Das ist nur einmal nötig. War Thunder muss auf diesem Computer laufen.',"If the browser asks for access to apps or devices on your network, click “Allow”. You only need to do this once. War Thunder must be running on this computer."))]}

/* ---------- Anzeige rechts ---------- */
/* letztes Wort reicht, davor steht das Geschwaderkuerzel */
function setMe(n){live.me=n.trim().split(/\s+/).pop()||'';lsave();live.raw.forEach(scoreMsg);liveBox();drawRight()}
function liveSec(){return S.live?el('div',{class:'sec',id:'live'}):null}
let liveSig='';const chk=(t,v,fn)=>el('label',{class:'ck'},el('input',{type:'checkbox',checked:!!v,on:{change:e=>fn(e.target.checked?1:0)}}),t);
const MODES=[['voice',_t('Sprache','Voice'),_t('Sagt genau, was los ist und was du tun sollst, zum Beispiel: Red zone. SAM site, two o\'clock, twelve kilometers. Turn right, heading zero nine zero.','Says exactly what is going on and what to do, for example: Red zone. SAM site, two o\'clock, twelve kilometers. Turn right, heading zero nine zero.')],
  ['codes',_t('Military Codes','Military codes'),_t('Kurze NATO-Begriffe, viel schneller gesprochen: Mud. Two o\'clock, twelve. Right, zero nine zero.','Short NATO brevity, much faster: Mud. Two o\'clock, twelve. Right, zero nine zero.')],
  ['tones',_t('Nur Töne','Tones only'),_t('Kurze Töne, der Text steht auf der Karte.','Short tones, the text is on the map.')],['off',_t('Aus','Off'),_t('Kein Ton. Die Hinweise stehen weiter auf der Karte.','No sound. The hints stay on the map.')]];
const GLOS=[['Dirt',_t('gelbe Zone, Radar sieht dich fast','yellow zone, radar almost sees you')],['Mud',_t('rote Zone, SAM kann dich treffen','red zone, SAM can hit you')],['Defend',_t('tiefrot, sofort raus','deep red, get out now')],['Naked',_t('wieder sicher','safe again')],['Right / Left',_t('Kurs, auf den du drehen sollst','heading to turn to')],['Deck',_t('runter unter diese Höhe in Metern','descend below this height in metres')],['Jink',_t('durchfliegen, nicht geradeaus','push through, do not fly straight')],['Bandit',_t('Gegnerjäger','enemy fighter')],['Pop up',_t('gerade neu aufgetaucht','has just appeared')],['Shack',_t('Ziel zerstört','target destroyed')],['Site active',_t('Stellung steht wieder','site is back up')],['Bingo',_t('Treibstoff reicht gerade noch heim','just enough fuel to get home')],['Steerpoint',_t('dein Punkt auf der Karte','your point on the map')]];
function testOut(){alertOut('enter_red',{who:'sam',clock:2,km:12,turn:1,hd:90},3)}
function setMode(m){live.mode=m;lsave();sndInit();if(m==='voice'||m==='codes')voxLoad().then(()=>{vox.end=0;testOut()});else{vox.end=0;try{speechSynthesis.cancel()}catch(e){}testOut()}liveSig='';liveBox()}
/* Kurs, Hoehe und Team getrennt von den Warnungen */
const NAVS=[[0,_t('Aus','Off')],[1,_t('Bei Änderung','On changes')],[2,_t('Alle 20 s','Every 20 s')]],TVS=[['voice',_t('Sprache','Voice')],['tones',_t('Nur Töne','Tones only')],['off',_t('Aus','Off')]];
function setCall(k,v){live[k]=v;lsave();sndInit();vox.end=0;const go=()=>{if(k==='nav'&&v)tell(navIds(1,90,{g:50}),4);else if(k==='tv'){snd.vol=live.vol;if(v==='voice')speak([(style()==='codes'?'u_':'t_')+'go_strike'],4,'team_go');else if(v==='tones')play(['team_go'],4)}};if(voiceUse())voxLoad().then(go);else go();liveSig='';liveBox()}
function callBox(){const seg=(k,L)=>el('div',{class:'seg'},L.map(([v,n])=>el('button',{type:'button','aria-pressed':String(live[k]===v),on:{click:()=>setCall(k,v)}},n)));
  return el('div',{},el('div',{class:'warnm'},el('b',{},_t('Kurs und Höhe','Heading and altitude')),seg('nav',NAVS),el('p',{class:'mu'},_t('Führt dich auf deiner Route, zum Beispiel: Turn right, heading zero nine zero. Descend to fifty meters above ground. Bei Gefahr haben die Warnungen Vorrang.','Guides you along your route, for example: Turn right, heading zero nine zero. Descend to fifty meters above ground. Warnings take priority in danger.')),hearBox('nav',_t('Ansagen anhören','Listen to the calls'))),
    hearBox('nuke',_t('Ansagen bei Atombombe und vom Commander anhören','Listen to the nuke and commander calls')),TM.up===0?null:el('div',{class:'warnm'},el('b',{},_t('Teamansagen','Team calls')),seg('tv',TVS),el('p',{class:'mu'},_t('Neuer Auftrag, Countdown, wann du auslöst oder köderst, ob du zu früh oder zu spät bist und was deine Mitspieler gerade tun.','New task, countdown, when to release or bait, whether you are early or late and what your teammates are doing.')),live.tv==='off'?null:live.tv==='tones'?hearBox('teamtones',_t('Töne anhören, was heißt welcher?','Listen to the tones and what they mean')):hearBox('team',_t('Ansagen anhören','Listen to the calls'))))}
/* waehrend die Maus gedrueckt ist, nichts neu aufbauen, sonst geht der Klick verloren */
let held=0;addEventListener('pointerdown',()=>{held=Date.now()},true);for(const e of['pointerup','pointercancel'])addEventListener(e,()=>{setTimeout(()=>held=0)},true);addEventListener('click',()=>{held=0},true);
function liveBox(){const b=$('#live');if(!b||held&&Date.now()-held<5e3)return;const O=objs(),K=ok(),fo=live.o.filter(q=>q.foe&&q.type==='aircraft'),me=live.pos,now=Date.now();
  const D_=Object.entries(live.dead).filter(([i])=>O[i]).sort((a,b)=>b[1].at-a[1].at);
  const sig=JSON.stringify([DB&&dbOk()&&DB.at,AG.L.map(q=>q.oi),AG.off,agOn(),live.esc?.lv,Math.round((escNow()?.p||0)/50),K,live.map,live.err,live.perm,live.wait,live.unk,live.wait&&[live.why,Date.now()-live.wt>25e3],fo.length,cvSig(),S.oi,S.here,!!me,busy,live.mode,live.nav,live.tv,!!live.ask,live.follow,live.me,SC.pts,live.cand,live.g&&[live.g.f,live.g.ny,live.g.tas,live.agl],D_.map(([i,q])=>[i,q.back&&Math.ceil((q.back-now)/6e4)]),live.open.map(q=>[q.name,q.n,q.cand])]);
  if(b.children.length&&(sig===liveSig||b.contains(document.activeElement)&&/^text/.test(document.activeElement.type)))return;liveSig=sig;
  const kids=[el('h3',{},_t('Live aus dem Spiel',"Live from the game"))];
  if(!K)kids.push(...help());else{
    kids.push(el('p',{},live.wait?_t('Verbunden. Warte, bis du im Flugzeug sitzt.',"Connected. Waiting until you are in an aircraft."):live.map?_t(`Verbunden, ${D.maps[live.map].n}.`,`Connected, ${D.maps[live.map].n}.`):_t('Verbunden, aber das ist keine der vier Nuclear-Escalation-Karten.',"Connected, but this is not one of the four Nuclear Escalation maps.")),
      live.unk&&!live.wait?el('p',{class:'am'},_t(`Für dein Flugzeug (${live.unk}) gibt es noch keine Beladungsdaten. Route und Warnungen gelten für ${P[S.p]?.n||'das gewählte Flugzeug'}.`,`There is no loadout data for your aircraft (${live.unk}) yet. Route and warnings apply to ${P[S.p]?.n||'the selected aircraft'}.`)):null,live.wait&&Date.now()-live.wt>25e3?waitHelp():null,nwBtn(),cvBox(),ovBox(),agBox(),rcBox(),fellBox(),dbBox(),live.map?flAsk():null,
      el('div',{class:'warnm'},el('b',{},_t('Warnungen','Warnings')),el('div',{class:'seg'},MODES.map(([k,n])=>el('button',{type:'button','aria-pressed':String(live.mode===k),on:{click:()=>setMode(k)}},n))),el('p',{class:'mu'},MODES.find(q=>q[0]===live.mode)[2],/voice|codes/.test(live.mode)?el('span',{},' ',_t('Stimme: ','Voice: '),el('a',{href:'https://elevenlabs.io',target:'_blank',rel:'noopener'},'elevenlabs.io')):null,live.mode==='codes'?el('details',{open:!!live.gl,on:{toggle:e=>{live.gl=e.target.open}}},el('summary',{},_t('Was heißt was?','What do they mean?')),el('ul',{class:'tl kl gl'},GLOS.map(([a,b])=>el('li',{},el('b',{},a),el('span',{},b))))):null),live.mode==='off'?null:hearBox(live.mode==='tones'?'tones':'voice',live.mode==='tones'?_t('Töne anhören, was heißt welcher?','Listen to the tones and what they mean'):_t('Ansagen anhören','Listen to the calls'))),
      callBox(),
      el('div',{class:'cks'},
        chk(_t('Karte folgt mir',"Map follows me"),live.follow,v=>{live.follow=v;lsave();draw()}),chk(_t('Punkt im Spiel (Mitteltaste) wählt das Ziel',"In-game point (middle mouse) picks the target"),live.ping,v=>{live.ping=v;live.poi=null;lsave()}),me?chk(_t('Route ab meiner Position',"Route from my position"),S.here,v=>{S.here=v;live.from=live.pos;refresh(1)}):null,
        el('label',{class:'ck'},_t('Lautstärke ',"Volume "),el('input',{type:'range',min:.1,max:1,step:.1,value:live.vol,on:{change:e=>{live.vol=+e.target.value;lsave();sndInit();vox.end=0;testOut()}}})),
        el('label',{class:'ck nm'},_t('Dein Spielername ',"Your player name "),el('input',{type:'text',value:live.me,placeholder:_t('damit eigene Treffer sicher zählen',"so your own hits count reliably"),list:'lnames',autocomplete:'off',on:{change:e=>{setMe(e.target.value)}}}),el('datalist',{id:'lnames'},live.cand.map(n=>el('option',{value:n}))),!live.me&&live.cand.length?el('div',{class:'opn'},el('span',{class:'mu'},_t('Bist du einer davon?',"Are you one of these?")),...live.cand.slice(0,4).map(n=>el('button',{class:'btn',type:'button',on:{click:()=>setMe(n)}},n))):null)));
    {const q=escBox();if(q)kids.push(q)}
    kids.push(...cockpit());
    if(live.ask)kids.push(el('div',{class:'opn ask'},el('span',{},el('b',{},_t('Welche SAMs hat der Gegner? ',"Which SAMs does the enemy have? ")),_t('Das zeigt die Spielkarte hier nicht eindeutig. Bis du wählst, können Zonen und Warnungen falsch sein.',"The game map does not show this clearly here. Until you choose, zones and warnings may be wrong.")),...live.ask.map(q=>el('button',{class:'btn',type:'button',on:{click:()=>setFoe(q)}},q.t===2?_t('Ost (S-75, Buk, S-300)',"East (S-75, Buk, S-300)"):'NATO (HAWK, Patriot)'))));
    if(live.open.length)kids.push(el('h4',{},_t('Zerstört, aber welche?',"Destroyed, but which one?")),el('p',{class:'mu'},_t('Das Spiel meldet den Abschuss, nicht den Ort. Bis du wählst, gilt die Stellung als aktiv.',"The game reports the kill, not the place. Until you choose, the site counts as active.")),...live.open.map(q=>el('div',{class:'opn'},el('span',{},`${q.n}× ${q.name}`),...q.cand.filter(i=>O[i]&&!S.dead.includes(i)).map(i=>el('button',{class:'btn',type:'button',on:{click:()=>kill(i)}},oname(O[i]))),el('button',{class:'btn',type:'button',on:{click:()=>{live.open=live.open.filter(x=>x!==q);liveBox()}}},_t('Weiß nicht',"Don't know")))));
    if(SC.m.length&&live.me){const m=SC.m[SC.m.length-1];kids.push(el('div',{class:'ptl'},el('span',{},el('b',{},nf(m.pts)),_t(' Punkte in diesem Gefecht'," points in this match")),el('button',{class:'link',type:'button',on:{click:()=>show('rank')}},RANKS[rankOf(SC.pts)][1])))}
    if(D_.length)kids.push(el('h4',{},_t('Zerstört',"Destroyed")),el('ul',{class:'tl kl'},D_.map(([i,q])=>el('li',{},el('span',{},(O[i].t===cfg().team?_t('Eigenes ',"Friendly "):'')+oname(O[i]),el('small',{class:'mu',style:'display:block'},(q.back?_t(`kommt in etwa ${Math.max(1,Math.ceil((q.back-now)/6e4))} min wieder`,`back in about ${Math.max(1,Math.ceil((q.back-now)/6e4))} min`):q.af?_t('laut Karte im Spiel weg, die Flak dort kann noch stehen',"gone on the in-game map, its guns may still be there"):_t('bleibt nach heutigem Stand weg',"stays gone as far as known"))+(q.sure?'':_t(', Ort vermutet',", location assumed")))),el('button',{class:'btn',type:'button',on:{click:()=>kill(+i)}},_t('Steht noch',"Still there"))))));}
  b.replaceChildren(...kids.filter(Boolean))}
/* alles, was das Spiel ueber das eigene Flugzeug und die Lage verraet */
function cockpit(){const g=live.g,me=live.pos;if(!g)return[];const cell=(t,v,u,c)=>v==null?null:el('div',{class:'gz'+(c?' '+c:'')},el('span',{},t),el('b',{},v),el('i',{},u)),fu=g.f0?g.f/g.f0:0,th=g.eng.length?Math.max(...g.eng.map(q=>q.th||0)):null;
  const cells=[cell(_t('Tempo',"Speed"),g.tas!=null?nf(g.tas):null,'km/h'),cell('Mach',g.m!=null?g.m.toFixed(2).replace('.',_t(',','.')):null,''),cell(_t('Über Grund',"Above ground"),live.agl!=null?nf(live.agl):null,'m'),cell(_t('Steigen',"Climb"),g.vy!=null?nf(Math.round(g.vy)):null,'m/s'),cell(_t('Last',"Load"),g.ny!=null?g.ny.toFixed(1).replace('.',_t(',','.')):null,`g, max ${(live.gmax||0).toFixed(1).replace('.',_t(',','.'))}`),cell(_t('Schub',"Thrust"),th!=null?nf(th):null,th>100?_t('% Nachbrenner',"% afterburner"):'%')];
  const k=[el('div',{class:'gzs'},cells.filter(Boolean)),g.f!=null?el('div',{class:'fuel'+(g.min!=null&&g.min<4?' hot':'')},el('div',{},el('span',{},_t('Treibstoff',"Fuel")),el('b',{},`${nf(g.f)} kg`),el('span',{class:'mu'},g.min!=null?_t(`noch etwa ${g.min>=60?'über 60':Math.floor(g.min)} min bei diesem Schub`,`about ${g.min>=60?"over 60":Math.floor(g.min)} min left at this thrust`):_t('Verbrauch wird gemessen',"Measuring consumption"))),el('div',{class:'prog'},el('i',{style:`width:${Math.round(Math.min(1,fu)*100)}%`}))):null];
  const warn=[];if(g.gear>5&&g.ias>450)warn.push(_t('Fahrwerk ist draußen',"Gear is down"));if(g.flaps>5&&g.ias>650)warn.push(_t('Klappen sind draußen',"Flaps are down"));if(g.brake>5&&th>90)warn.push(_t('Bremsklappe ist offen',"Airbrake is open"));if(warn.length)k.push(el('p',{class:'am'},warn.join('. ')+'.'));
  if(me){const home=live.home||homeField(),air=live.o.filter(q=>q.type==='aircraft'&&!q.me).map(q=>({q,d:Math.hypot(q.x-me[0],q.z-me[1])})).sort((a,b)=>a.d-b.d),fo=air.filter(a=>a.q.foe),fr=air.filter(a=>!a.q.foe),sam=live.o.filter(q=>q.foe&&/^(SAM|SPAA|Radar)$/i.test(q.icon)).map(q=>({q,d:Math.hypot(q.x-me[0],q.z-me[1])})).sort((a,b)=>a.d-b.d);
    const ln=(t,v)=>el('li',{},el('span',{},t),el('b',{},v)),at=a=>_t(`${km(a.d)}, ${clockT(a.q.x,a.q.z)} Uhr`,`${km(a.d)}, ${clockT(a.q.x,a.q.z)} o'clock`);
    k.push(el('ul',{class:'stat lage'},[home?ln(_t('Nächstes eigenes Feld',"Nearest friendly field"),_t(`${km(home.d)}, ${clockT(home.o.x,home.o.z)} Uhr`,`${km(home.d)}, ${clockT(home.o.x,home.o.z)} o'clock`)):null,ln(_t('Gegnerjets auf der Karte',"Enemy jets on the map"),fo.length?_t(`${fo.length}, nächster ${at(fo[0])}`,`${fo.length}, nearest ${at(fo[0])}`):_t('keine',"none")),fr.length?ln(_t('Mitspieler',"Teammates"),_t(`${fr.length}, nächster ${at(fr[0])}`,`${fr.length}, nearest ${at(fr[0])}`)):null,sam.length?ln(_t('Sichtbare Flugabwehr',"Visible air defence"),at(sam[0])):null].filter(Boolean)))}
  return k.filter(Boolean)}
function paintLive(){if(!S.live||live.map!==S.map)return;if(live.poi){const x=X(live.poi.x),y=Z(live.poi.z),me=live.pos;if(me){cx.strokeStyle='#ffd84acc';cx.lineWidth=2;cx.setLineDash([3,6]);cx.beginPath();cx.moveTo(X(me[0]),Z(me[1]));cx.lineTo(x,y);cx.stroke();cx.setLineDash([])}
    for(const [c,w] of[['#0c1216',6],['#ffd84a',2.5]]){cx.strokeStyle=c;cx.lineWidth=w;cx.strokeRect(x-11,y-11,22,22)}cx.fillStyle='#ffd84a';cx.font='600 13px BC,sans-serif';cx.textAlign='left';cx.fillText(_t('Dein Punkt',"Your point"),x+17,y-8)}
  paintUnits();paintShip();paintNuke();
  for(const q of live.o){if(q.type==='airfield'||/respawn/.test(q.type)||!q.foe&&q.type!=='aircraft'||gvKind(q)||q.sh)continue;const x=X(q.x),y=Z(q.z),c=q.me?'#fff':q.foe?'#ff4a3d':'#5fc0ff';
    if(q.me&&live.path){cx.lineWidth=3;cx.setLineDash([7,5]);let px=x,py=y;live.path.forEach(([a,b,l],i)=>{const nx=X(a),ny=Z(b);cx.strokeStyle=l>=2?'#ff5a4c':l===1?'#f1cc3c':'#ffffffcc';cx.beginPath();cx.moveTo(px,py);cx.lineTo(nx,ny);cx.stroke();px=nx;py=ny;if((i+1)%10===0){cx.fillStyle='#fff';cx.font='600 12px BC,sans-serif';cx.fillText(i+1+' s',nx+7,ny-5)}});cx.setLineDash([])}
    if(q.type==='aircraft'){arrow(x,y,Math.atan2(q.dy,q.dx),q.me?15:10,'#0c1216');arrow(x,y,Math.atan2(q.dy,q.dx),q.me?12:7.5,c)}
    else{cx.fillStyle='#0c1216';cx.fillRect(x-4,y-4,8,8);cx.fillStyle=c;cx.fillRect(x-2.5,y-2.5,5,5)}}}
