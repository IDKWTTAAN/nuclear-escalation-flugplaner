'use strict';
/* Schiffe fahren feste Rundkurse. Aus den Kartendaten ist nur der Kurs bekannt, nicht wo auf ihm sie gerade sind.
   Zeigt die Spielkarte eins, uebernimmt die Seite die Stelle und faehrt es danach mit dem gemessenen Tempo auf seinem Kurs weiter.
   live.sh[Index]: {x,z,t,vis,v Tempo m/s,g Richtung auf dem Kurs,h Messpunkte,dn}, live.shm: Stand fuer den Rechner [x,z], live.shT: letzte Uebergabe */
live.sh={};live.shm={};live.shT=0;
const shClear=()=>{live.sh={};live.shm={};live.shT=0};
const shLen=p=>{const L=[0];p.forEach((a,i)=>{const b=p[(i+1)%p.length];L.push(L[i]+Math.hypot(b[0]-a[0],b[1]-a[1]))});return L};
/* naechste Stelle auf dem Kurs: Abstand, Strecke ab Punkt 0, Fahrtrichtung */
function shOn(p,x,z){const L=shLen(p);let r=null;p.forEach((a,i)=>{const b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],n=dx*dx+dz*dz||1,u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/n)),d=Math.hypot(x-a[0]-u*dx,z-a[1]-u*dz);if(!r||d<r.d)r={d,s:L[i]+u*Math.sqrt(n),tx:dx/Math.sqrt(n),tz:dz/Math.sqrt(n)}});return r}
function shAt(p,s){const L=shLen(p),T=L[p.length];s=((s%T)+T)%T;let i=0;while(i<p.length-1&&L[i+1]<s)i++;const a=p[i],b=p[(i+1)%p.length],u=(s-L[i])/(L[i+1]-L[i]||1);return[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u]}
function shPos(o,m,now=Date.now()){if(m.vis||!m.v||!o.p||o.p.length<2)return[m.x,m.z];const q=shOn(o.p,m.x,m.z),d=m.v*(now-m.t)/1e3;return shAt(o.p,q.s+m.g*d)}
const shIcon=o=>unitsAt(o).map(([u])=>live.names?.icons?.[u]).filter(Boolean);
function shipIn(){if(!live.map||live.map!==S.map||live.ask||!S.p)return;const now=Date.now(),t=cfg().team,O=objs(),V=live.o.filter(q=>LK(q)==='ship'),pr=[],uv=new Set,ui=new Set,M=live.sh;
  V.forEach((q,j)=>O.forEach((o,i)=>{if(o.k!=='ship'||o.me||!o.p||(o.t!==t)!==q.foe)return;const d=shOn(o.p,q.x,q.z).d;if(d>6000)return;const m=M[i],e=m&&shPos(o,m,now),I=shIcon(o);
    /* erst das passende Schiff, dann das, das dort sein muesste, dann der naechste Kurs */
    pr.push([d+(I.length&&!I.includes(q.icon)?5000:0)+(m?Math.min(4000,Math.hypot(e[0]-q.x,e[1]-q.z)*.5)-1500:0)+(S.dead.includes(i)?9000:0),j,i])}));
  pr.sort((a,b)=>a[0]-b[0]);
  for(const [,j,i] of pr){if(uv.has(j)||ui.has(i))continue;uv.add(j);ui.add(i);const q=V[j],o=O[i],m=M[i]||={h:[]};q.sh=1;if(!m.vis)m.h=[];(m.h||=[]).push([now,q.x,q.z]);while(m.h.length>1&&now-m.h[0][0]>9e4)m.h.shift();
    const a=m.h[0],dt=(now-a[0])/1e3,d=Math.hypot(q.x-a[1],q.z-a[2]);if(dt>=10&&d>40&&d/dt<40){const c=shOn(o.p,q.x,q.z);m.v=d/dt;m.g=(q.x-a[1])*c.tx+(q.z-a[2])*c.tz<0?-1:1}else if(dt>40&&d<20)m.v=0;
    Object.assign(m,{x:q.x,z:q.z,t:now,vis:1});
    /* als zerstoert gemeldet, faehrt aber noch: die Zuordnung war falsch */
    if(S.dead.includes(i)&&!live.dead[i]?.man){m.dn=(m.dn||0)+1;if(m.dn>40){m.dn=0;revive(i,0)}}else m.dn=0}
  for(const i in M)if(!ui.has(+i))M[i].vis=0;
  for(const i in M){const o=O[i];if(!o||o.k!=='ship'){delete M[i];continue}if(o.c==='aircraftcarrier'&&o.t===t&&S.mv?.[i]&&!M[i].vis)continue;const[x,z]=shPos(o,M[i],now);o.x=Math.round(x);o.z=Math.round(z)}
  /* Rechner nur nachziehen, wenn es sich lohnt: neu entdeckt sofort, sonst hoechstens alle 45 s */
  const D_=Object.keys(M).filter(i=>O[i].t!==t&&!S.dead.includes(+i)).map(i=>{const p=live.shm[i];return{i,n:!p,d:p?Math.hypot(p[0]-O[i].x,p[1]-O[i].z):1e9}});
  if(!busy&&(D_.some(q=>q.n)&&now-live.shT>8e3||now-live.shT>45e3&&D_.some(q=>q.d>(+q.i===S.oi?800:2500)))){live.shT=now;live.shm={};for(const q of D_)live.shm[q.i]=[O[q.i].x,O[q.i].z];S.mv={...S.mv,...shMv()};lsave();clearTimeout(live.rf);live.rf=setTimeout(()=>refresh(1),300)}}
/* vierter Wert: Stelle ist bekannt, der Rechner nimmt dann nicht mehr den ganzen Kurs als Gefahr. Nach 15 Minuten ohne Sicht wieder */
const shMv=()=>{const r={};for(const i in live.shm){const m=live.sh[i],o=objs()[i];if(m&&o)r[i]=[...live.shm[i],o.t,Date.now()-m.t<9e5?1:0]}for(const i in live.gm)r[i]=live.gm[i];return r};
const shOf=o=>o.k==='ship'&&!o.me&&live.on&&live.map===S.map?live.sh[objs().indexOf(o)]||0:null;
function shTip(o){const m=shOf(o);if(m===null)return[];return[el('p',{class:'mu'},!m?_t('Noch nicht gesichtet. Das ist nur sein Startpunkt, es kann überall auf dem gestrichelten Kurs sein.','Not spotted yet. This is only its start point, it can be anywhere on the dashed course.'):m.vis?_t('Gerade auf der Spielkarte zu sehen.','Visible on the in-game map right now.'):_t(`Zuletzt gesehen ${ago(m.t)}. ${m.v?'Seitdem auf seinem Kurs weitergerechnet.':'Das ist die letzte bekannte Stelle.'}`,`Last seen ${ago(m.t)}. ${m.v?'Projected along its course since then.':'This is the last known position.'}`))]}
function paintShip(){const o=typeof openTip==='number'?objs()[openTip]:null;if(!o||o.k!=='ship'||!o.p||o.p.length<2)return;cx.beginPath();o.p.forEach((a,i)=>i?cx.lineTo(X(a[0]),Z(a[1])):cx.moveTo(X(a[0]),Z(a[1])));cx.closePath();cx.setLineDash([6,6]);cx.strokeStyle='#e6ecefaa';cx.lineWidth=1.6;cx.stroke();cx.setLineDash([])}
