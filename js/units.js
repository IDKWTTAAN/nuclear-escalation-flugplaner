'use strict';
/* Alle gesichteten Bodenfahrzeuge des Gegners, jedes einzeln. Die Spielkarte zeigt sie nur, solange sie jemand sieht. Hier bleibt jedes stehen,
   bis das Kampfprotokoll es als zerstoert meldet, du es abhakst oder das Gefecht wechselt. Wer gefahren ist, wird weitergerechnet und als Schaetzung gezeichnet.
   Seit 2.63.0.54 stehen die Fahrzeuge einer SAM-Stellung in jedem Gefecht anders, die Stellung selbst bleibt am selben Ort.
   live.gv: {id,x,z,ic Symbol,k Art,t0,t,vis,tv verschwunden um,h Messpunkte,v [m/s Ost,Nord],mv faehrt,hs feste Stellung oder null,ds Ziel [x,z]} */
live.gv=[];live.gm={};live.gmT=0;let gvId=0,GVG=[];const GV_OLD=45*60e3,GV_V=5.6,GV_MOV=['mlrs','tbm','coast'];
const aaUnit=u=>!!D.aa?.[u]||/^(SAM|SPAA)$/i.test(live.names?.icons?.[u]||'');
const gvKind=q=>{if(!q.foe||q.type!=='ground_model')return null;if(/^Radar$/i.test(q.icon))return'radar';if(/^MLRS/i.test(q.icon))return'mlrs';if(/^TBM/i.test(q.icon))return'tbm';const k=LK(q);return k==='ship'?null:k};
const aaClear=()=>{lkClear();nwClear();live.gv=[];live.gm={};live.gmT=0;shClear()};
const ago=t=>{const s=(Date.now()-t)/1e3;return s<60?_t('gerade eben','just now'):_t(`vor ${Math.floor(s/60)} min`,`${Math.floor(s/60)} min ago`)};
/* vermutete Stelle jetzt: in Fahrtrichtung bis zum Ziel, ohne erkennbares Ziel hoechstens 4 km */
const gvEst=m=>!m.vis&&!!m.v;
function gvPos(m,now=Date.now()){if(!gvEst(m))return[m.x,m.z];const s=Math.hypot(...m.v),d=s*(now-m.t)/1e3;if(m.ds){const dx=m.ds[0]-m.x,dz=m.ds[1]-m.z,D_=Math.hypot(dx,dz)||1,u=Math.min(1,d/D_);return[m.x+dx*u,m.z+dz*u]}const e=Math.min(4000,d);return[m.x+m.v[0]/s*e,m.z+m.v[1]/s*e]}
/* wohin faehrt es? Raketenwerfer zu einem ihrer festen Plaetze, alles andere zum Depot oder Stuetzpunkt in Fahrtrichtung */
function gvDest(m){const O=objs(),t=cfg().team,a=Math.atan2(m.v[0],m.v[1]);let L=[],lim=50;if(m.hs!=null&&O[m.hs]?.ma){L=O[m.hs].ma;lim=75}else for(const o of O)if(!o.me&&(['base','strong'].includes(o.k)||o.t!==t&&['fuel','ammo'].includes(o.k)))L.push([o.x,o.z]);
  let b=null;for(const p of L){const d=Math.hypot(p[0]-m.x,p[1]-m.z);if(d<250||d>45e3)continue;const w=Math.abs(norm_(Math.atan2(p[0]-m.x,p[1]-m.z)-a))/rad;if(w>lim)continue;const c=w*400+d*.5;if(!b||c<b.c)b={c,p}}return b?.p||null}
/* gehoert es zu einer festen Stellung? */
function gvHome(m){const O=objs(),t=cfg().team;let b=null;O.forEach((o,i)=>{if(o.t===t||o.me||o.k==='ship'||S.dead.includes(i))return;const mob=GV_MOV.includes(o.k),d=Math.hypot((o.x0??o.x)-m.x,(o.z0??o.z)-m.z);let r;
    if(m.k==='mlrs'||m.k==='tbm'){if(o.k!==m.k&&!(o.k==='coast'&&m.k==='mlrs'))return;r=9000}else if(mob){if(o.k!=='coast'||m.k!=='spaa')return;r=6000}else{if(m.mv)return;r=o.k==='airfield'||o.k==='main'?2500:1500}
    const c=d/r+(m.k==='radar'&&!['sam_s','sam_l','ewr'].includes(o.k)?.6:0)+(m.k==='spaa'&&['fuel','ammo','ewr'].includes(o.k)?.2:0)+(mob&&m.k==='spaa'?.3:0);if(d<r&&(!b||c<b.c))b={c,i}});return b?b.i:null}
function unitsIn(){if(!live.map||live.map!==S.map||live.ask||!S.p)return;const now=Date.now(),V=live.o.filter(q=>q.gk=gvKind(q)),um=new Set,uv=new Set,pr=[];
  const M=live.gv=live.gv.filter(m=>!m.mv||m.vis||now-m.t<GV_OLD);
  V.forEach((q,i)=>M.forEach((m,j)=>{if(m.k!==q.gk)return;const e=gvPos(m,now),d=Math.min(Math.hypot(m.x-q.x,m.z-q.z),Math.hypot(e[0]-q.x,e[1]-q.z)),age=(now-m.t)/1e3;
    /* sichtbar gebliebene nah; wer steht, bleibt es; wer faehrt oder nur kurz zu sehen war, darf inzwischen weg sein */
    const lim=m.mv?Math.min(12e3,250+age*22):m.hs==null&&now-m.t0<3e5?Math.min(4000,250+age*12):400;if(d<lim)pr.push([d+(m.ic===q.icon?0:400),i,j])}));pr.sort((a,b)=>a[0]-b[0]);
  for(const [,i,j] of pr){if(uv.has(i)||um.has(j))continue;uv.add(i);um.add(j);const m=M[j],q=V[i];if(!m.vis||!m.h)m.h=[];m.h.push([now,q.x,q.z]);while(m.h.length>1&&now-m.h[0][0]>60e3)m.h.shift();
    /* Tempo ueber mindestens 8 s, sonst zaehlt nur das Raster der Karte */
    const a=m.h[0],dt=(now-a[0])/1e3,dx=q.x-a[1],dz=q.z-a[2],d=Math.hypot(dx,dz);if(dt>=8){if(d>60&&d/dt<30){m.v=[dx/dt,dz/dt];m.mv=1}else if(dt>25&&d<40){m.v=null;m.mv=0}}
    Object.assign(m,{x:q.x,z:q.z,ic:q.icon,t:now,vis:1,tv:0})}
  V.forEach((q,i)=>{if(!uv.has(i))M.push({id:++gvId,x:q.x,z:q.z,ic:q.icon,k:q.gk,t0:now,t:now,vis:1,tv:0,h:[[now,q.x,q.z]],v:null,mv:0,hs:null,ds:null})});
  M.forEach((m,j)=>{if(m.t!==now){if(m.vis){m.vis=0;m.tv=now;if(m.v)m.ds=gvDest(m)}}else m.hs=gvHome(m)});
  if(M.length>400)live.gv=M.sort((a,b)=>b.vis-a.vis||(b.hs==null)-(a.hs==null)||b.t-a.t).slice(0,400);
  if(M.length&&now-(live.gvS||0)>15e3){live.gvS=now;lsave()}gvMove(now)}
/* Raketenwerfer, taktische Raketen und Kuestenbatterien wechseln den Platz: die Stellung geht mit */
function gvMove(now){const O=objs(),by={};for(const m of live.gv){if(m.hs==null||!GV_MOV.includes(O[m.hs]?.k))continue;const p=gvPos(m,now),q=by[m.hs];if(!q||q.k==='spaa'&&m.k!=='spaa'||m.k===q.k&&m.t>q.t)by[m.hs]={k:m.k,t:m.t,p}}
  let nw=0,far=0;for(const i in by){const o=O[i],p=by[i].p;o.x0??=o.x;o.z0??=o.z;o.x=Math.round(p[0]);o.z=Math.round(p[1]);const g=live.gm[i];if(!g)nw=1;else if(Math.hypot(g[0]-o.x,g[1]-o.z)>700)far=1}
  if(!busy&&(nw&&now-live.gmT>8e3||far&&now-live.gmT>45e3)){live.gmT=now;for(const i in by)live.gm[i]=[O[i].x,O[i].z,O[i].t];S.mv={...S.mv,...live.gm};clearTimeout(live.rf);live.rf=setTimeout(()=>refresh(1),300)}}
function gvReset(o,i){if(o.x0!=null){o.x=o.x0;o.z=o.z0;delete o.x0;delete o.z0}if(i!=null)delete live.gm[i]}
const gvUnseen=(o,i)=>GV_MOV.includes(o.k)&&live.on&&live.map===S.map&&o.t!==cfg().team&&!live.gv.some(m=>m.hs===i);

/* ---------- Was wurde zerstoert? ----------
   Das Protokoll nennt Fahrzeug und Schuetze, aber keinen Ort. Verschwindet im selben Moment genau ein passendes Symbol von der Karte, ist der Ort sicher.
   Sonst zaehlt die Entfernung des Schuetzen, und nur, wenn sie eindeutig ist. Sonst bleibt das Fahrzeug stehen */
const gvFits=(k,m)=>k.veh?m.k===k.veh:k.units.some(u=>{const i=live.names?.icons?.[u];return i?i.toLowerCase()===m.ic.toLowerCase():aaUnit(u)&&m.k==='spaa'});
function gvFind(k,at,mine){const L=live.hist.filter(q=>Math.abs(q.t-at)<40e3),aim=mine&&S.oi!=null?S.oi:null,ids=aim!=null?objs()[aim]?.ids:null,
    dist=m=>{const e=gvPos(m,at);let d=1e9;for(const q of L)for(const f of mine?(q.me?[q.me]:[]):q.fr)d=Math.min(d,Math.hypot(f[0]-e[0],f[1]-e[1]));return d},
    C=live.gv.filter(m=>m.t0<at+1e3&&gvFits(k,m)).map(m=>({m,p:gvPos(m,at),d:(dist(m)+300)*(ids?.includes(m.id)||aim!=null&&m.hs===aim?.4:1)}));
  const pick=(A,max,f)=>{A.sort((a,b)=>a.d-b.d);const a=A[0];if(!a||a.d>max)return null;const b=A.find(c=>Math.hypot(c.p[0]-a.p[0],c.p[1]-a.p[1])>2500);return b&&b.d<a.d*f?null:{a,one:!b}};
  /* gerade verschwunden und an nur einer Stelle: sicher */
  const V=C.filter(c=>!c.m.vis&&c.m.tv&&Math.abs(c.m.tv-at)<7e3),v=pick(V,mine?12e4:1e9,1.4);if(v)return{m:v.a.m,sure:v.one||mine};if(V.length)return null;
  const w=pick(C.filter(c=>!c.m.vis),mine?5e4:8e3,1.4);return w?{m:w.a.m,sure:false}:null}
function gvCut(ids){const X=new Set(ids);live.gv=live.gv.filter(m=>!X.has(m.id));live.t=0;lsave();liveSpots();draw()}
/* jede Meldung sechs Sekunden spaeter auswerten, dann ist das Symbol weg. els: bisheriger Weg ueber feste Stellungen */
function gvKill(k,at,mine,els){if(!live.gv.some(m=>gvFits(k,m)))return els(null);const key=live.key,mid=live.mid;setTimeout(()=>{if(live.key!==key||live.mid!==mid||!live.on)return;const g=gvFind(k,at,mine);if(!g)return els(null);
    const h=g.m.hs;if(!g.sure){const c=guess(k,mine,at)[0];if(c&&c.oi!==h&&c.d<4800)return els(null)}gvCut([g.m.id]);if(h!=null&&g.sure)hit(h,k,at,1);else els(h==null&&g.sure?'frei':null)},6000)}
/* Lkw und Panzer der Kolonnen: eigene Namensliste mit Art und Team */
function gvLog(msg,at){const N=live.names?.veh;if(!N||!live.gv.length)return;live.vk||=Object.keys(N).sort((a,b)=>b.length-a.length);const k=parse(msg,live.vk,N);if(!k||k.units[1]!==3-cfg().team)return;gvKill({veh:k.units[0],units:[],name:k.name},at,!!live.me&&k.by.includes(live.me),()=>{})}
/* feste Stellung zerstoert: was dort gesichtet wurde und nicht mehr zu sehen ist, gehoerte dazu */
function gvGone(oi){const n=live.gv.length;live.gv=live.gv.filter(m=>m.vis||m.hs!==oi);if(n!==live.gv.length)live.t=0}

/* ---------- Texte und Listen ---------- */
const GVN=[[/^(SAM|SPAA|AirDefen[cs]e)$/i,'Flugabwehr','Air defence'],[/^Radar$/i,'Radar','Radar'],[/^MLRS/i,'Raketenwerfer','Rocket launcher'],[/^TBM/i,'Boden-Boden-Rakete','Ballistic missile launcher'],[/^IFV/i,'Schützenpanzer','IFV'],[/^APC/i,'Transportpanzer','APC'],[/^SPG/i,'Artilleriepanzer','Self-propelled gun'],[/Destroyer/i,'Jagdpanzer','Tank destroyer'],[/Tank$/i,'Panzer','Tank'],[/^Tracked/i,'Kettenfahrzeug','Tracked vehicle'],[/Wheeled|Truck/i,'Lkw','Truck']];
/* genauer Name, wenn in der Stellung nur ein Fahrzeug dieser Art steht */
function gvName(m){const o=m.hs!=null?objs()[m.hs]:null;if(o){const U=(compo(o)||[]).filter(([u])=>(live.names?.icons?.[u]||(D.aa[u]?'SAM':'')).toLowerCase()===m.ic.toLowerCase());const n=[...new Set(U.map(([u])=>dName(u)))];if(n.length===1&&n[0])return n[0]}const g=GVN.find(q=>q[0].test(m.ic));return g?_t(g[1],g[2]):m.ic}
const gvSum=L=>{const c={};for(const m of L){const n=gvName(m);c[n]=(c[n]||0)+1}return Object.entries(c).sort((a,b)=>b[1]-a[1]).map(([n,k])=>`${k}× ${n}`).join(', ')};
const gvAt=o=>o.ids?live.gv.filter(m=>o.ids.includes(m.id)):[],gvInfo=L=>L.length?{n:L.length,vis:L.some(m=>m.vis),t:Math.max(...L.map(m=>m.t)),v:L.find(m=>m.v)?.v,est:L.every(m=>!m.vis)&&L.some(gvEst)}:null;
const cvWay=v=>{const a=(Math.atan2(v[0],v[1])*180/Math.PI+360)%360;return[_t('Norden','north'),_t('Nordosten','northeast'),_t('Osten','east'),_t('Südosten','southeast'),_t('Süden','south'),_t('Südwesten','southwest'),_t('Westen','west'),_t('Nordwesten','northwest')][Math.round(a/45)%8]};
function cvName(o){const c=gvInfo(gvAt(o));return`${o.k==='spaa'?_t('Flugabwehr','Air defence'):KIND[o.k]}${o.n>1?` (${o.n})`:''}${c&&!c.vis&&Date.now()-c.t>6e4?', '+ago(c.t):''}${c?.est?_t(', geschätzt',', estimated'):''}`}
function gvState(L){const c=gvInfo(L);if(!c)return'';return(c.vis?_t('Gerade auf der Spielkarte zu sehen.','Visible on the in-game map right now.'):c.est?_t(`Geschätzte Stelle: zuletzt gesehen ${ago(c.t)}, seitdem weitergerechnet. Such auch etwas davor und dahinter.`,`Estimated position: last seen ${ago(c.t)}, projected since then. Also search a little ahead and behind.`):_t(`Zuletzt gesehen ${ago(c.t)}, stand still. Bleibt hier, bis es zerstört ist.`,`Last seen ${ago(c.t)}, standing still. Stays here until destroyed.`))+(c.v?_t(` Fährt Richtung ${cvWay(c.v)}.`,` Heading ${cvWay(c.v)}.`):'')}
function cvTip(o){const L=gvAt(o);return L.length?[el('p',{},gvSum(L)),el('p',{class:'mu'},gvState(L))]:[]}
/* feste Stellungen: was dort steht und was davon gesehen wurde */
function siteTip(o,i){if(o.me||o.k==='ship'||o.k==='airfield'||o.k==='main')return[];const r=[],C=(compo(o)||[]).map(([u,n])=>`${n}× ${dName(u)}`).concat((o.vh?.[S.era]||[]).map(([n,c])=>`${c}× ${n}`)).join(', '),L=live.on&&live.map===S.map?live.gv.filter(m=>m.hs===i):[];if(C)r.push(el('p',{},_t('Dort stehen ','Stationed there: ')+C+'.'));
  if(L.length)r.push(el('p',{class:'mu'},_t('Gesichtet: ','Spotted: ')+gvSum(L)+'. '+gvState(L)));else if(o.k==='sam_s'||o.k==='sam_l')r.push(el('p',{class:'mu'},_t('Die Stellung ist immer hier, ihre Fahrzeuge stehen in jedem Gefecht anders, bis etwa 160 m um den Punkt.','The site is always here, its vehicles are placed differently every match, up to about 160 m around the point.')));
  else if(GV_MOV.includes(o.k)&&o.t!==cfg().team)r.push(el('p',{class:'mu'},_t('Wechselt den Platz. Das ist nur der Startpunkt, die Kreise zeigen die möglichen Stellen.','Changes position. This is only the start point, the circles show the possible places.')));return r}
const gvOne=o=>{closeTip();gvCut(gvAt(o).sort((a,b)=>a.vis-b.vis||b.t-a.t).slice(0,1).map(m=>m.id))},gvAll=o=>{closeTip();gvCut(o.ids||[])};
const cvBtns=o=>{const n=gvAt(o).length;return n?[n>1?el('button',{class:'btn',type:'button',on:{click:()=>gvOne(o)}},_t('Eins zerstört','One destroyed')):null,el('button',{class:'btn',type:'button',on:{click:()=>gvAll(o)}},n>1?_t(`Alle ${n} zerstört`,`All ${n} destroyed`):_t('Ist zerstört','Is destroyed'))].filter(Boolean):[]};
const cvTargets=()=>{const me=live.pos;return objs().map((o,i)=>({o,i,d:me?Math.hypot(o.x-me[0],o.z-me[1]):0})).filter(q=>q.o.live&&q.o.ids?.length&&(q.o.k==='convoy'||q.o.k==='column')).sort((a,b)=>(b.o.k==='convoy')-(a.o.k==='convoy')||a.d-b.d||b.o.n-a.o.n).slice(0,10)};
const cvSig=()=>cvTargets().map(q=>{const c=gvInfo(gvAt(q.o));return[q.i,q.o.n,Math.round(q.d/1e3),c&&!c.vis&&Math.floor((Date.now()-c.t)/3e4)]});
function cvBox(){const L=cvTargets();if(!L.length)return null;const me=live.pos;
  return el('div',{},el('h4',{},_t('Konvois und Kolonnen','Convoys and columns')),el('p',{class:'mu'},_t('Bleiben hier und auf der Karte, bis sie zerstört sind.','They stay here and on the map until destroyed.')),el('ul',{class:'tl cvl'},L.map(({o,i,d})=>{const c=gvInfo(gvAt(o)),r=ranks.find(q=>q.oi===i);
    return el('li',{},el('button',{type:'button','aria-pressed':String(i===S.oi),on:{click:()=>target(i)}},el('span',{},`${KIND[o.k]}${o.n>1?` (${o.n})`:''}`),r?lvEl(r.risk):null,el('span',{class:'mu'},[me&&live.hd!=null?_t(`${km(d)}, ${clockT(o.x,o.z)} Uhr`,`${km(d)}, ${clockT(o.x,o.z)} o'clock`):me?km(d):'',c?.vis?_t('gerade sichtbar','visible now'):c?_t('gesehen ','seen ')+ago(c.t):'',c?.est?_t('Stelle geschätzt','position estimated'):''].filter(Boolean).join(', '))),el('button',{class:'btn',type:'button',on:{click:()=>gvAll(o)}},_t('Zerstört','Destroyed')))})))}

/* ---------- Zeichnen ----------
   Weit weg ein Punkt mit Zahl, nah jedes Fahrzeug an seiner Stelle. Rot gefuellt: gerade sichtbar. Dunkel mit gelbem Rand: gemerkt. Gestrichelt: geschaetzt */
function gvSign(m,x,y,est){const c=m.vis?'#ff4a3d':'#0c1216',s=m.vis?'#0c1216':'#ffb52e';cx.fillStyle=c;cx.strokeStyle=s;cx.lineWidth=2;cx.setLineDash(est?[3,2.5]:[]);cx.beginPath();
  if(m.k==='spaa'){cx.moveTo(x,y-7);cx.lineTo(x+7,y+5.5);cx.lineTo(x-7,y+5.5);cx.closePath()}else if(m.k==='radar')cx.arc(x,y,6,0,7);else if(m.k==='mlrs'||m.k==='tbm'){cx.moveTo(x,y-7);cx.lineTo(x+7,y);cx.lineTo(x,y+7);cx.lineTo(x-7,y);cx.closePath()}else if(m.k==='convoy')cx.rect(x-7,y-4,14,8);else cx.rect(x-5.5,y-5.5,11,11);cx.fill();cx.stroke();cx.setLineDash([]);
  if(m.k==='radar'){cx.beginPath();cx.arc(x,y,2,0,7);cx.fillStyle=s;cx.fill()}}
/* Beschriftung nur, wo Platz ist: darunter, darueber, sonst weglassen */
function gvLab(B,t,x,y,r,sz){cx.font=`500 ${sz}px BSC,sans-serif`;const w=cx.measureText(t).width/2+3;for(const yy of[y+r+9,y-r-9]){const b=[x-w,yy-8,x+w,yy+8];if(B.some(a=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3]))continue;B.push(b);txt(t,x,yy,'#ffe2b8',500,sz);return}}
function paintUnits(){const now=Date.now(),t=cfg().team,O=objs(),main=cx.canvas===cv,st_=O.map((o,i)=>[o,i]).filter(([o])=>o.t!==t&&!o.ids&&o.k!=='ship'&&visible(o)),L=[],G=[];
  for(const m of live.gv){const p=gvPos(m,now),x=X(p[0]),y=Z(p[1]);if(x<-30||y<-30||x>CW+30||y>CH+30)continue;const h=m.hs!=null?O[m.hs]:null;
    if(h&&(GV_MOV.includes(h.k)&&m.k!=='spaa'||['cover','spaa','ewr'].includes(h.k)&&visible(h)&&Math.hypot(X(h.x)-x,Z(h.z)-y)<16||st_.some(([o])=>Math.hypot(X(o.x)-x,Z(o.z)-y)<20)))continue;L.push({m,x,y,p,est:gvEst(m)})}
  /* gerade sichtbare zuerst, damit Punkte ruhig stehen bleiben */
  L.sort((a,b)=>a.m.id-b.m.id);for(const q of L){let g=null,bd=20;for(const c of G){const d=Math.hypot(c.x-q.x,c.y-q.y);if(d<bd){bd=d;g=c}}if(!g){G.push(g={x:q.x,y:q.y,L:[]})}g.L.push(q);const n=g.L.length;g.x+=(q.x-g.x)/n;g.y+=(q.y-g.y)/n}
  const LB=G.map(g=>[g.x-8,g.y-8,g.x+8,g.y+8]),LT=[];
  for(const g of G){const n=g.L.length,vis=g.L.some(q=>q.m.vis),est=!vis&&g.L.some(q=>q.est);
    if(est){const a=g.L.find(q=>q.est),r=Math.min(5000,300+(now-a.m.t)/1e3*Math.max(GV_V,Math.hypot(...a.m.v))*.35)*view.s,lx=X(a.m.x),ly=Z(a.m.z);cx.beginPath();cx.arc(g.x,g.y,Math.max(r,14),0,7);cx.fillStyle='#ffb52e1f';cx.fill();cx.setLineDash([5,5]);cx.strokeStyle='#ffb52eaa';cx.lineWidth=1.4;cx.stroke();if(Math.hypot(lx-g.x,ly-g.y)>16){cx.beginPath();cx.moveTo(lx,ly);cx.lineTo(g.x,g.y);cx.stroke()}cx.setLineDash([])}
    if(n===1){const q=g.L[0];g.r=10;gvSign(q.m,q.x,q.y,q.est);if(view.s>.03)LT.push([gvName(q.m)+(q.est?_t(' (geschätzt)',' (estimated)'):''),q.x,q.y,8,12])}
    else{g.r=9+Math.min(6,n*.6);cx.beginPath();cx.arc(g.x,g.y,g.r,0,7);cx.fillStyle=vis?'#d8392d':'#1a2229';cx.fill();cx.lineWidth=2.2;cx.setLineDash(est?[4,3]:[]);cx.strokeStyle=vis?'#0c1216':'#ffb52e';cx.stroke();cx.setLineDash([]);cx.font=`600 ${n>9?12:13}px BSC,sans-serif`;cx.textAlign='center';cx.textBaseline='middle';cx.fillStyle='#fff';cx.fillText(n,g.x,g.y+.5)}
    const J=new Set(g.L.map(q=>S.spots.findIndex(o=>o.ids?.includes(q.m.id))));g.sp=J.size===1?[...J][0]:-1;const H=new Set(g.L.map(q=>q.m.hs));g.hs=H.size===1?[...H][0]:null;
    if(g.sp>=0&&view.s>.0042&&!(n===1&&view.s>.03)&&g.L.length>=(S.spots[g.sp].n||1)*.6)LT.push([oname(S.spots[g.sp]),g.x,g.y,g.r+2,13])}
  for(const q of LT)gvLab(LB,...q);
  if(main)GVG=G;
  /* moegliche Plaetze der angeklickten Batterie, bekannter Umkreis einer SAM-Stellung */
  const o=typeof openTip==='number'?O[openTip]:null;if(o?.ma&&o.t!==t){cx.setLineDash([4,4]);cx.strokeStyle='#ffb52ecc';cx.lineWidth=1.6;for(const p of o.ma){cx.beginPath();cx.arc(X(p[0]),Z(p[1]),9,0,7);cx.stroke()}cx.setLineDash([])}
  if(view.s>.05)for(const [q,i] of st_)if((q.k==='sam_s'||q.k==='sam_l')&&!live.gv.some(m=>m.hs===i)){cx.beginPath();cx.arc(X(q.x),Z(q.z),165*view.s,0,7);cx.setLineDash([4,4]);cx.strokeStyle='#ff8a80aa';cx.lineWidth=1.4;cx.stroke();cx.setLineDash([])}}
/* Maus und Finger */
const gvHit=(x,y)=>{if(!live.on||live.map!==S.map)return null;let b=null,bd=5;for(const g of GVG){const d=Math.hypot(g.x-x,g.y-y)-g.r;if(d<bd){bd=d;b=g}}return b};
function gvTipAt(g,open){const t=$('#tip'),L=g.L.map(q=>q.m),one=L.length===1?L[0]:null,o=g.hs!=null?objs()[g.hs]:null,k=[el('h3',{},one?gvName(one):_t(`${L.length} Fahrzeuge`,`${L.length} vehicles`)),one?null:el('p',{},gvSum(L)),o?el('p',{class:'mu'},_t('Gehört zu: ','Belongs to: ')+oname(o)):null,el('p',{class:'mu'},gvState(L)),!open&&!one?el('p',{class:'mu'},_t('Näher heranzoomen zeigt jedes Fahrzeug.','Zoom in to see each vehicle.')):null];
  if(open)k.push(el('div',{class:'row'},el('button',{class:'btn',type:'button',on:{click:()=>{closeTip();gvCut(L.map(m=>m.id))}}},one?_t('Ist zerstört','Is destroyed'):_t(`Alle ${L.length} zerstört`,`All ${L.length} destroyed`)),!one?el('button',{class:'btn',type:'button',on:{click:()=>gvZoom(g)}},_t('Heranzoomen','Zoom in')):null));
  t.replaceChildren(...k.filter(Boolean));t.hidden=false;t.classList.toggle('open',!!open);const w=t.offsetWidth,h=t.offsetHeight;t.style.left=Math.max(6,Math.min(CW-w-6,g.x+18))+'px';t.style.top=Math.max(6,Math.min(CH-h-6,g.y-h/2))+'px'}
function gvZoom(g){const A=g.L.map(q=>q.p),xs=A.map(p=>p[0]),zs=A.map(p=>p[1]),w=Math.max(200,Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs));closeTip();view={map:S.map,x:(Math.max(...xs)+Math.min(...xs))/2,z:(Math.max(...zs)+Math.min(...zs))/2,s:Math.max(view.s,Math.min(1,Math.min(CW,CH)*.5/w))};draw()}
function gvClick(g){if(g.sp>=0&&g.L.length>=(S.spots[g.sp].n||1)){const i=baseN()+g.sp;openTip=i;placeTip(i,1)}else{const p=g.L[0].p;openTip={x:g.L.length>1?ux(g.x):p[0],z:g.L.length>1?uz(g.y):p[1],gv:1};gvTipAt(g,1)}draw()}
