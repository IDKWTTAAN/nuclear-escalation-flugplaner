'use strict';
/* Gesichtete Konvois und Panzerkolonnen. Die Spielkarte zeigt sie nur kurz. Hier bleibt jedes Fahrzeug stehen, bis das Kampfprotokoll es als zerstoert meldet,
   du es abhakst, das Gefecht wechselt oder es 30 Minuten niemand mehr gesehen hat.
   Laut Spieldateien: ein Flugabwehrpanzer und vier Lkw, vom Werk zu einem Depot. Wer sich beim Hinsehen bewegt hat, wird geradeaus weitergerechnet, hoechstens 4 km.
   live.cv: {id,x,z,k convoy|column,t0,t,vis,h Messpunkte,v [m/s Ost,Nord],mv faehrt} */
live.cv=[];let cvId=0;const CV_OLD=30*60e3,CV_V=5.6;
const cvKind=q=>{if(!q.foe)return null;const k=LK(q);return k==='convoy'||k==='column'?k:null};
const cvPos=(m,now=Date.now())=>{if(m.vis||!m.v)return[m.x,m.z];const s=Math.hypot(...m.v),d=Math.min(4000,s*(now-m.t)/1e3);return[m.x+m.v[0]/s*d,m.z+m.v[1]/s*d]};
function cvIn(){if(!live.map||live.map!==S.map||live.ask)return;const now=Date.now(),M=live.cv=live.cv.filter(m=>now-m.t<CV_OLD),V=live.o.filter(cvKind),um=new Set,uv=new Set,pr=[];
  V.forEach((q,i)=>{const k=cvKind(q);M.forEach((m,j)=>{if(m.k!==k)return;const e=cvPos(m,now),d=Math.min(Math.hypot(m.x-q.x,m.z-q.z),Math.hypot(e[0]-q.x,e[1]-q.z));if(d<Math.min(6000,250+(now-m.t)/1e3*22))pr.push([d,i,j])})});pr.sort((a,b)=>a[0]-b[0]);
  for(const [,i,j] of pr){if(uv.has(i)||um.has(j))continue;uv.add(i);um.add(j);const m=M[j],q=V[i];if(!m.vis||!m.h)m.h=[];m.h.push([now,q.x,q.z]);while(m.h.length>1&&now-m.h[0][0]>60e3)m.h.shift();
    /* Tempo ueber mindestens 8 s, sonst zaehlt nur das Raster der Karte */
    const a=m.h[0],dt=(now-a[0])/1e3,dx=q.x-a[1],dz=q.z-a[2],d=Math.hypot(dx,dz);if(dt>=8){if(d>60&&d/dt<30){m.v=[dx/dt,dz/dt];m.mv=1}else if(dt>30&&d<40)m.v=null}
    Object.assign(m,{x:q.x,z:q.z,t:now,vis:1})}
  M.forEach((m,j)=>{if(!um.has(j))m.vis=0});if(M.length&&now-(live.cvS||0)>15e3){live.cvS=now;lsave()}V.forEach((q,i)=>{if(!uv.has(i))M.push({id:++cvId,x:q.x,z:q.z,k:cvKind(q),t0:now,t:now,vis:1,h:[[now,q.x,q.z]],v:null,mv:0})});if(M.length>200){const w=m=>(m.mv?2:0)+(m.shown?1:0)+(m.vis?1:0);live.cv=M.sort((a,b)=>w(b)-w(a)||b.t-a.t).slice(0,200)}}
/* fuer liveSpots: Fahrzeuge an ihrer vermuteten Stelle */
const cvList=()=>live.cv.map(m=>{const[x,z]=cvPos(m);return{type:'ground_model',icon:m.k==='convoy'?'Wheeled':'Tracked',foe:true,x,z,id:m.id,mv:m.mv}});
/* Abschussmeldung ohne Ort: fuenf Sekunden warten, dann das wahrscheinlichste Fahrzeug nehmen. Ist es nicht eindeutig, bleibt es stehen */
function cvLog(msg,at){const N=live.names?.veh;if(!N||!live.cv.length)return;live.vk||=Object.keys(N).sort((a,b)=>b.length-a.length);const k=parse(msg,live.vk,N);if(!k||k.units[1]!==3-cfg().team)return;
  const kind=k.units[0],mine=!!live.me&&k.by.includes(live.me),key=live.key,mid=live.mid;
  setTimeout(()=>{if(live.key!==key||live.mid!==mid)return;const L=live.hist.filter(q=>Math.abs(q.t-at)<40e3),aim=S.oi!=null&&objs()[S.oi]?.ids,dist=m=>{const e=cvPos(m,at);let d=1e9;for(const q of L)for(const f of mine?(q.me?[q.me]:[]):q.fr)d=Math.min(d,Math.hypot(f[0]-e[0],f[1]-e[1]));return d};
    const C=live.cv.filter(m=>m.k===kind&&m.t0<at+1e3).map(m=>({m,d:(dist(m)+300)*(m.vis?3:Math.abs(m.t-at)<9e3?.15:1)*(mine&&aim?.includes(m.id)?.4:1)})).sort((a,b)=>a.d-b.d),a=C[0];if(!a||a.d>(mine?5e4:8e3))return;
    const b=C.find(c=>Math.hypot(c.m.x-a.m.x,c.m.z-a.m.z)>2500);if(b&&b.d<a.d*1.4)return;cvDrop([a.m.id])},5000)}
function cvDrop(ids){const X=new Set(ids);live.cv=live.cv.filter(m=>!X.has(m.id));live.t=0;lsave();liveSpots();draw()}
const cvAt=o=>o.ids?live.cv.filter(m=>o.ids.includes(m.id)):[],cvSeen=o=>{const L=cvAt(o);return L.length?{n:L.length,vis:L.some(m=>m.vis),t:Math.max(...L.map(m=>m.t)),v:L.find(m=>m.v)?.v}:null};
const cvWay=v=>{const a=(Math.atan2(v[0],v[1])*180/Math.PI+360)%360;return[_t('Norden','north'),_t('Nordosten','northeast'),_t('Osten','east'),_t('Südosten','southeast'),_t('Süden','south'),_t('Südwesten','southwest'),_t('Westen','west'),_t('Nordwesten','northwest')][Math.round(a/45)%8]};
function cvName(o){const c=cvSeen(o);return`${KIND[o.k]}${o.n>1?` (${o.n})`:''}${c&&!c.vis&&Date.now()-c.t>6e4?', '+ago(c.t):''}`}
function cvTip(o){const c=cvSeen(o);if(!c)return[];return[el('p',{class:'mu'},(c.vis?_t('Gerade auf der Spielkarte zu sehen.','Visible on the in-game map right now.'):_t(`Zuletzt gesehen ${ago(c.t)}. ${c.v?'Die Stelle ist weitergerechnet, such auch etwas davor und dahinter.':'Hier wurde er zuletzt gesehen, er kann weitergefahren sein.'}`,`Last seen ${ago(c.t)}. ${c.v?'The position is projected, so also search a little ahead and behind.':'This is where it was last seen, it may have moved on.'}`))+(c.v?_t(` Fährt Richtung ${cvWay(c.v)}.`,` Heading ${cvWay(c.v)}.`):'')),o.k==='convoy'?el('p',{class:'mu'},_t('Zu jedem Konvoi gehört meist ein Flugabwehrpanzer.','Each convoy usually has one anti-air vehicle.')):null].filter(Boolean)}
/* zuerst das am laengsten nicht gesehene */
const cvOne=o=>{closeTip();const L=cvAt(o).sort((a,b)=>a.vis-b.vis||b.t-a.t);cvDrop(L.slice(0,1).map(m=>m.id))},cvAll=o=>{closeTip();cvDrop(o.ids||[])};
const cvBtns=o=>{const n=cvAt(o).length;return n?[n>1?el('button',{class:'btn',type:'button',on:{click:()=>cvOne(o)}},_t('Eins zerstört','One destroyed')):null,el('button',{class:'btn',type:'button',on:{click:()=>cvAll(o)}},n>1?_t(`Alle ${n} zerstört`,`All ${n} destroyed`):_t('Ist zerstört','Is destroyed'))].filter(Boolean):[]};
const cvTargets=()=>{const me=live.pos;return objs().map((o,i)=>({o,i,d:me?Math.hypot(o.x-me[0],o.z-me[1]):0})).filter(q=>q.o.live&&q.o.ids?.length&&(q.o.k==='convoy'||q.o.k==='column')).sort((a,b)=>(b.o.k==='convoy')-(a.o.k==='convoy')||a.d-b.d||b.o.n-a.o.n).slice(0,10)};
const cvSig=()=>cvTargets().map(q=>{const c=cvSeen(q.o);return[q.i,q.o.n,Math.round(q.d/1e3),c&&!c.vis&&Math.floor((Date.now()-c.t)/3e4)]});
function cvBox(){const L=cvTargets();if(!L.length)return null;const me=live.pos;
  return el('div',{},el('h4',{},_t('Konvois und Kolonnen','Convoys and columns')),el('p',{class:'mu'},_t('Bleiben hier und auf der Karte, bis sie zerstört sind, höchstens 30 Minuten.','They stay here and on the map until destroyed, 30 minutes at most.')),el('ul',{class:'tl cvl'},L.map(({o,i,d})=>{const c=cvSeen(o),r=ranks.find(q=>q.oi===i);
    return el('li',{},el('button',{type:'button','aria-pressed':String(i===S.oi),on:{click:()=>target(i)}},el('span',{},`${KIND[o.k]}${o.n>1?` (${o.n})`:''}`),r?lvEl(r.risk):null,el('span',{class:'mu'},[me&&live.hd!=null?_t(`${km(d)}, ${clockT(o.x,o.z)} Uhr`,`${km(d)}, ${clockT(o.x,o.z)} o'clock`):me?km(d):'',c?.vis?_t('gerade sichtbar','visible now'):c?_t('gesehen ','seen ')+ago(c.t):''].filter(Boolean).join(', '))),el('button',{class:'btn',type:'button',on:{click:()=>cvAll(o)}},_t('Zerstört','Destroyed')))})))}
/* je Fahrzeug ein Quadrat: gefuellt gerade sichtbar, hohl zuletzt gesehen. Der Strich fuehrt zur vermuteten Stelle */
function paintCv(){const now=Date.now();for(const o of S.spots){if(!o.live||!o.ids)continue;const L=cvAt(o);if(!L.length||L.some(m=>m.vis))continue;const t=Math.max(...L.map(m=>m.t)),r=Math.min(5000,Math.max(300,(now-t)/1e3*CV_V*(L.some(m=>m.v)?.5:1)));cx.beginPath();cx.arc(X(o.x),Z(o.z),r*view.s,0,7);cx.fillStyle='#ffb52e1f';cx.fill();cx.setLineDash([5,5]);cx.strokeStyle='#ffb52eaa';cx.lineWidth=1.4;cx.stroke();cx.setLineDash([])}
  for(const m of live.cv){if(!m.shown&&!m.mv)continue;const e=cvPos(m,now),x=X(m.x),y=Z(m.z),a=X(e[0]),b=Z(e[1]);if(Math.hypot(a-x,b-y)>6){cx.beginPath();cx.moveTo(x,y);cx.lineTo(a,b);cx.strokeStyle='#ffb52ecc';cx.lineWidth=1.6;cx.stroke()}
    cx.fillStyle=m.vis?'#ff4a3d':'#0c1216';cx.strokeStyle=m.vis?'#0c1216':'#ffb52e';cx.lineWidth=1.8;cx.beginPath();cx.rect(x-3.5,y-3.5,7,7);cx.fill();cx.stroke()}}
/* Lkw als Zeichen auf der Karte */
function cvMark(x,y,z,col){z=Math.max(1.15,z*1.2);const w=11*z,h=6*z;cx.save();cx.fillStyle=col?'#f0564a':'#ffb52e';cx.strokeStyle='#0c1216';cx.lineWidth=2;cx.beginPath();cx.rect(x-w,y-h,w*1.25,h*1.7);cx.rect(x+w*.35,y-h*.35,w*.62,h*1.05);cx.stroke();cx.fill();for(const q of[-.6,.62]){cx.beginPath();cx.arc(x+w*q,y+h*.8,h*.42,0,7);cx.fillStyle='#0c1216';cx.fill()}cx.restore()}
