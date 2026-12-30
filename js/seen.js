'use strict';
/* Gesichtete Flugabwehr. Die Spielkarte zeigt Fahrzeuge nur, solange sie jemand sieht. Hier bleibt jedes einzeln an der letzten Stelle stehen,
   bis das Kampfprotokoll es als zerstoert meldet, du es abhakst oder das Gefecht wechselt.
   live.aa: {id,x,z,ic,t0,t,vis,r: gemeldeter Abschuss wartet} */
live.aa=[];let aaId=0;
const isAA=q=>q.type==='ground_model'&&q.foe&&/^(SAM|SPAA|AirDefen[cs]e)$/i.test(q.icon),aaUnit=u=>!!D.aa?.[u]||/^(SAM|SPAA|Radar)$/i.test(live.names?.icons?.[u]||'');
const aaClear=()=>{live.aa=[];live.cv=[];shClear()};
function seenIn(){if(!live.map||live.map!==S.map||live.ask)return;const now=Date.now(),M=live.aa,V=live.o.filter(isAA),um=new Set,uv=new Set,pr=[];
  /* wiedererkennen: sichtbar gebliebene nah, lange nicht gesehene duerfen inzwischen ein Stueck gefahren sein */
  V.forEach((q,i)=>M.forEach((m,j)=>{const d=Math.hypot(m.x-q.x,m.z-q.z),age=(now-m.t)/1e3;if(d<Math.min(2500,250+age*12))pr.push([d+(m.ic===q.icon?0:400),i,j])}));pr.sort((a,b)=>a[0]-b[0]);
  for(const [,i,j] of pr){if(uv.has(i)||um.has(j))continue;uv.add(i);um.add(j);Object.assign(M[j],{x:V[i].x,z:V[i].z,ic:V[i].icon,t:now,vis:1})}
  M.forEach((m,j)=>{if(!um.has(j))m.vis=0});V.forEach((q,i)=>{if(!uv.has(i))M.push({id:++aaId,x:q.x,z:q.z,ic:q.icon,t0:now,t:now,vis:1})});if(M.length>150)M.splice(0,M.length-150)}
/* Das Protokoll nennt keinen Ort. Erst fuenf Sekunden warten, dann ist das Symbol von der Karte weg.
   Entfernt wird nur, wenn die Stelle eindeutig ist, sonst bleibt lieber eins zu viel stehen */
function seenKill(k,at,mine){if(!k.units.some(aaUnit)||!live.aa.length)return;const key=live.key,mid=live.mid;setTimeout(()=>{if(live.key!==key||live.mid!==mid)return;const L=live.hist.filter(q=>Math.abs(q.t-at)<40e3),dist=m=>{let d=1e9;for(const q of L){if(mine){if(q.me)d=Math.min(d,Math.hypot(q.me[0]-m.x,q.me[1]-m.z))}else for(const f of q.fr)d=Math.min(d,Math.hypot(f[0]-m.x,f[1]-m.z))}return d};
    const C=live.aa.filter(m=>m.t0<at+1e3).map(m=>({m,d:dist(m)*(m.vis?3:Math.abs(m.t-at)<9e3?.15:1)})).sort((a,b)=>a.d-b.d),a=C[0];if(!a||a.d>(mine?25e3:8e3))return;
    /* gehoert der Abschuss eher zu einer festen Stellung? */
    const g=guess(k,mine,at)[0];if(g&&g.d<a.d*.6)return;const b=C.find(c=>Math.hypot(c.m.x-a.m.x,c.m.z-a.m.z)>2000);if(b&&b.d<a.d*1.4)return;
    live.aa=live.aa.filter(m=>m!==a.m);live.t=0;lsave();liveSpots();draw()},5000)}
/* feste Stellung zerstoert: was dort gesichtet wurde, gehoerte dazu */
function seenGone(o){const n=live.aa.length;live.aa=live.aa.filter(m=>m.vis||Math.hypot(m.x-o.x,m.z-o.z)>1500);if(n!==live.aa.length)live.t=0}
const seenAt=o=>live.aa.filter(m=>Math.hypot(m.x-o.x,m.z-o.z)<2000),ago=t=>{const s=(Date.now()-t)/1e3;return s<60?_t('gerade eben','just now'):_t(`vor ${Math.floor(s/60)} min`,`${Math.floor(s/60)} min ago`)};
/* von Hand abhaken: eins (das zuletzt verschwundene) oder alle */
function seenDel(o,all){const L=seenAt(o).sort((a,b)=>a.vis-b.vis||b.t-a.t),X=new Set(all?L:L.slice(0,1));live.aa=live.aa.filter(m=>!X.has(m));closeTip();live.t=0;lsave();liveSpots();draw()}
function seenTip(o){const L=seenAt(o),v=L.filter(m=>m.vis).length;if(!L.length)return[];const t=Math.max(...L.map(m=>m.t));return[el('p',{class:'mu'},v===L.length?_t('Gerade auf der Spielkarte zu sehen.','Visible on the in-game map right now.'):_t(`Gesichtet: ${L.length}, gerade sichtbar: ${v}. Zuletzt gesehen ${ago(t)}. Bleibt auf der Karte, bis sie zerstört ist.`,`Spotted: ${L.length}, visible now: ${v}. Last seen ${ago(t)}. Stays on the map until destroyed.`))]}
function seenBtns(o){const n=seenAt(o).length;return n?[n>1?el('button',{class:'btn',type:'button',on:{click:()=>seenDel(o,0)}},_t('Eine zerstört','One destroyed')):null,el('button',{class:'btn',type:'button',on:{click:()=>seenDel(o,1)}},n>1?_t(`Alle ${n} zerstört`,`All ${n} destroyed`):_t('Ist zerstört','Is destroyed'))].filter(Boolean):[]}
function paintSeen(){for(const m of live.aa){const x=X(m.x),y=Z(m.z);cx.globalAlpha=m.vis?1:.75;cx.beginPath();cx.moveTo(x,y-7);cx.lineTo(x+7,y+5.5);cx.lineTo(x-7,y+5.5);cx.closePath();cx.fillStyle=m.vis?'#ff4a3d':'#0c1216';cx.fill();cx.strokeStyle=m.vis?'#0c1216':'#ff7a6e';cx.lineWidth=2;cx.stroke();cx.globalAlpha=1}}
