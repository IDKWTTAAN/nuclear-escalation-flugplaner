'use strict';
/* Alarm bei gegnerischer Atombombe. Das Spiel sagt an der Schnittstelle nicht, welches Symbol der Traeger ist. Erkannt wird er deshalb an
   a) einem eigenen Symbol auf der Karte, b) dem Zeichen ☢ vor dem Flugzeugnamen im Kampfprotokoll, c) einer Warnung im Teamchat, d) dem Knopf, e) einem Mitspieler mit dieser Seite.
   Welches Flugzeug es ist: angetippt, mit der Mitteltaste im Spiel markiert oder das, das am ehesten auf ein eigenes Flugfeld zufliegt (vermutet).
   NW.on: {t0,by,sure,id Spur,x,z,v,hd,t zuletzt gesehen,g Feld}. NW.r: Aufgaben aller aus icept.js */
const NW={on:null,tr:[],id:0,r:null,pk:null,mute:0,pt:null,said:{},ch:null,b:0,at:0,sf:null,hit:0,end:null};
const NW_GONE=75e3,NWR={int:_t('Abfangen','Intercept'),cut:_t('Weg versperren','Block its path'),cov:_t('Jäger fernhalten','Keep fighters away'),out:_t('Flugfeld verlassen','Leave the airfield'),go:_t('Weitermachen','Carry on')};
/* Spuren aller sichtbaren Gegnerflugzeuge, weil die Schnittstelle keine Kennungen liefert */
function nwTracks(){const now=live.t0||Date.now(),V=live.o.filter(q=>q.foe&&q.type==='aircraft'),pr=[],a=new Set,b=new Set;NW.tr=NW.tr.filter(t=>now-t.t<NW_GONE);
  V.forEach((q,i)=>NW.tr.forEach((t,j)=>{const dt=(now-t.t)/1e3,x=t.x+Math.sin(t.hd)*t.v*dt,z=t.z+Math.cos(t.hd)*t.v*dt,d=Math.hypot(q.x-x,q.z-z);if(d<500+dt*(dt>5?160:330))pr.push([d+(t.ic===q.icon?0:3000),i,j])}));pr.sort((x,y)=>x[0]-y[0]);
  const upd=(t,q)=>{t.h.push([now,q.x,q.z]);while(t.h.length>2&&now-t.h[0][0]>9e3)t.h.shift();const o=t.h[0],dt=(now-o[0])/1e3,d=Math.hypot(q.x-o[1],q.z-o[2]);if(dt>2.5&&d>150){t.v=Math.max(90,Math.min(800,d/dt));t.hd=Math.atan2(q.x-o[1],q.z-o[2]);t.ok=1}else if(!t.ok&&(q.dx||q.dy))t.hd=Math.atan2(q.dx,-q.dy);Object.assign(t,{x:q.x,z:q.z,ic:q.icon,ty:q.type,t:now});q.tr=t.id};
  for(const [,i,j] of pr){if(a.has(i)||b.has(j))continue;a.add(i);b.add(j);const t=NW.tr[j];if(now-t.t>4e3)t.h=[];upd(t,V[i])}
  V.forEach((q,i)=>{if(a.has(i))return;const t={id:++NW.id,h:[],v:270,hd:0,ok:0};upd(t,q);NW.tr.push(t)})}
/* eigenes Feld, auf das es zufliegt: kleinste Abweichung vom Kurs, dann das naechste */
function nwGoal(t){let b=null;for(const {o,i} of ownFields()){const d=Math.hypot(o.x-t.x,o.z-t.z),a=Math.abs(ICP.ang(Math.atan2(o.x-t.x,o.z-t.z)-t.hd))/rad;if(a>55&&d>9e3)continue;const c=a/14+d/6e4+(o.k==='main'?.3:0);if(!b||c<b.c)b={i,c,d}}return b}
const nwEst=()=>{const n=NW.on;if(!n||n.x==null)return null;const s=Math.min(90,Math.max(0,(Date.now()-n.t)/1e3));return s<2?{...n,s:0}:{...n,s,x:n.x+Math.sin(n.hd)*n.v*s,z:n.z+Math.cos(n.hd)*n.v*s}};
function nwStart(by,o={}){const now=Date.now();if(!live.on||!live.map||live.map!==S.map||live.ask)return;if(NW.on){if(o.sure&&!NW.on.sure)Object.assign(NW.on,{sure:1,id:o.id??NW.on.id});return}if(by!=='me'&&now<NW.mute)return;
  NW.on={t0:now,by,sure:o.sure?1:0,id:o.id??null,x:o.x??null,z:o.z??null,v:o.v||270,hd:o.hd||0,t:o.x!=null?now:0,g:null};NW.end=null;NW.said={};NW.r=NW.pk=null;NW.sf=null;NW.at=0;NW.pt=null;nwIn();nwSay(['alarm'],4,'nuke');nwPlan();nwDraw()}
function nwEnd(why){if(!NW.on)return;const lead=tmLead();NW.on=null;NW.r=null;NW.pk=null;NW.mute=Date.now()+(why==='me'?12e4:3e4);NW.end={why,t:Date.now()};if(lead&&TM.plan?.nk){TM.plan=TM.send={...TM.plan,nk:null};TM.next=0}
  if(why==='down')nwSay(['dead'],3,'target_down');if(live.pos)live.msg={text:why==='down'?_t('Atombomber abgeschossen. Weiter mit deinem Auftrag.','Nuclear bomber down. Back to your task.'):_t('Nuke-Alarm beendet. Weiter mit deinem Auftrag.','Nuke alert over. Back to your task.'),prio:2,t:Date.now()};GD.t=0;nwDraw();hud();draw()}
function nwPick(t,sure=1){const n=NW.on;if(!n)return nwStart('me',{id:t.id,sure,x:t.x,z:t.z,v:t.v,hd:t.hd});Object.assign(n,{id:t.id,sure:sure||n.sure});NW.at=0;nwIn();nwPlan();nwDraw();draw()}
/* Mitteltaste im Spiel auf oder neben dem Gegner: gilt als "der ist es". Der Punkt ist damit verbraucht und wird kein Flugziel */
function nwPing(){const q=live.pq,n=NW.on;if(!q){NW.pt=null;return 0}if(NW.pt&&Math.hypot(q.x-NW.pt[0],q.z-NW.pt[1])<150)return 1;if(!n||live.poi&&Math.hypot(q.x-live.poi.rx,q.z-live.poi.rz)<150)return 0;
  const t=NW.tr.filter(t=>Date.now()-t.t<8e3).map(t=>[Math.hypot(t.x-q.x,t.z-q.z),t]).sort((a,b)=>a[0]-b[0])[0];if(!t||t[0]>7e3)return 0;NW.pt=[q.x,q.z];nwPick(t[1]);return 1}
/* nach jeder Kartenabfrage */
function nwIn(){if(!live.map||live.map!==S.map||live.ask||!S.p)return;const now=Date.now();
  if(!NW.on){const q=live.o.find(q=>q.foe&&q.tr&&/nuke|nuclear|atom|killstreak/i.test(q.icon+' '+q.type));if(q){const t=NW.tr.find(t=>t.id===q.tr);nwStart('icon',{...t,sure:1})}
    else{const m=TM.room&&TM.mem.find(m=>m.id!==TM.id&&m.map===S.map&&m.side===S.side&&m.age<8&&m.state?.nk);if(m){const [x,z,v,d,s]=m.state.nk;nwStart('mate',{x,z,v,hd:d*rad,sure:s});if(NW.on)NW.on.id=nwNear(x,z)?.id??null}}
    if(!NW.on)return}
  const n=NW.on;let t=n.id!=null?NW.tr.find(t=>t.id===n.id):null;
  /* noch keins gewaehlt: das Flugzeug, das am schnellsten bei einem eigenen Feld ist. Gewechselt wird nur bei klarem Unterschied */
  if(!n.sure){const L=NW.tr.filter(t=>now-t.t<6e3).map(t=>{const g=nwGoal(t);return g?{t,c:g.c*20+g.d/t.v+(/bomber/i.test(t.ic)?-120:0)}:null}).filter(Boolean).sort((a,b)=>a.c-b.c),c=L[0],o=L.find(q=>q.t===t);if(c&&(!o||c.c<o.c*.7)){t=c.t;n.id=t.id}}
  /* Spur verloren: taucht in der Naehe der Vorhersage wieder eins auf, ist es dasselbe */
  if(!t&&n.x!=null){const e=nwEst(),q=nwNear(e.x,e.z,3e3+e.s*120);if(q){t=q;n.id=q.id}}
  if(t){if(now-t.t<3e3)Object.assign(n,{x:t.x,z:t.z,v:t.v,hd:t.hd,t:now})}
  else{const m=TM.room&&TM.mem.filter(m=>m.id!==TM.id&&m.map===S.map&&m.age<8&&m.state?.nk).sort((a,b)=>b.state.nk[5]-a.state.nk[5])[0];if(m&&(!n.t||now-n.t>6e3)&&srv()-m.state.nk[5]<2e4){const [x,z,v,d]=m.state.nk;Object.assign(n,{x,z,v,hd:d*rad,t:now-(srv()-m.state.nk[5])})}}
  if(n.x==null){if(now-n.t0>9e4)nwEnd('weg');return}
  const e=nwEst(),g=nwGoal(e);if(!g||!n.g||g.i!==n.g){if((n.gn=n.gc===g?.i?(n.gn||0)+1:1)>=(n.g==null?1:6))n.g=g?.i??null;n.gc=g?.i}
  const gone=now-n.t;if(NW.hit&&now-NW.hit<2e4&&now-NW.hit>4e3){NW.hit=0;if(gone>2500)return nwEnd('down')}
  if(gone>NW_GONE||gone>2e4&&n.g!=null&&objs()[n.g]&&Math.hypot(objs()[n.g].x-e.x,objs()[n.g].z-e.z)<3000)nwEnd('weg')}
const nwNear=(x,z,r=6e3)=>NW.tr.filter(t=>Date.now()-t.t<4e3).map(t=>[Math.hypot(t.x-x,t.z-z),t]).filter(q=>q[0]<r).sort((a,b)=>a[0]-b[0])[0]?.[1];
/* Kampfprotokoll: "Name (☢F-16CM)" am Anfang handelt, am Ende faellt oder stuerzt ab */
function nwLog(m){if(!m.includes('☢'))return;m=m.replace(/\u200b/g,'').replace(/\t/g,' ').trim();const own_=[live.me,...TM.mem.map(q=>q.name)].filter(n=>n&&n.length>2);
  if(/\([^()]*☢[^()]*\)\.?$/.test(m)||/^[^()]*\([^()]*☢[^()]*\)(?!.*\().{0,40}(crash|abgest|разбил|écras|estrell|schiant)/i.test(m)){const v=m.slice(m.lastIndexOf('(')-30);if(!own_.some(n=>v.includes(n)))NW.hit=Date.now();return}
  if(own_.some(n=>m.startsWith(n)||m.split('(')[0].includes(n)))return;
  /* auf wessen Seite? Zerstoert es Einheiten, die nur wir haben, ist es der Gegner */
  const k=parse(m);if(!k)return;const t=cfg().team,has=w=>objs().some(o=>(o.t0??o.t)===w&&!o.me&&unitsAt(o).some(([u])=>k.units.includes(u)));if(has(t)&&!has(3-t))nwStart('log')}
/* Teamchat: nur auf Warnwoerter geprueft, nichts wird gespeichert oder gesendet */
const NUKW=/nuke|nuclear|☢|\batom|kernwaffe|ядер|ядро|нюк|核|핵/i,FOEW=/enem|hostile|incoming|inbound|intercept|their|gegner|feind|abfang|враг|враж|против|перехват|敌|敵|적/i;
function nwChat(L){if(!Array.isArray(L))return;const first=NW.ch==null;for(const q of L){if(!num(q.id))continue;const nw=q.id>(NW.ch??-1);NW.ch=Math.max(NW.ch??0,q.id);if(first||!nw||q.enemy)continue;const m=String(q.msg||'');if(NUKW.test(m)&&FOEW.test(m))nwStart('chat')}if(first)NW.ch??=0}

/* ---------- Rechnen ---------- */
/* was haengt gerade dran? Es zaehlt die geplante Beladung, nach dem Ausloesepunkt gilt sie als abgeworfen */
function nwGear(){const p=P[S.p];if(!p?.lo_)return{ld:0,R:700};const o=S.oi!=null?objs()[S.oi]:null,air=!!live.pos,l=air&&o&&S.role!=='air'?loadFor(roleOf(o.k),o):lo('air'),R=l=>l?Math.max(0,...l.w.filter(([b])=>W[b].k.startsWith('aam')).map(([b])=>ICP.range(W[b].k,W[b].r))):0;return{ld:air&&!p.nk&&GD.ph!==1&&strike(l)?1:0,R:R(l)||700,Ra:R(lo('air'))||700}}
const nwP=(u,ld,R)=>({v0:P[u]?.v0,v1:P[u]?.v1,ld,R});
const nwT=()=>{const e=nwEst();if(!e)return null;const o=e.g!=null?objs()[e.g]:null;return{x:e.x,z:e.z,v:e.v,hd:e.hd,g:o?[o.x,o.z]:null,rel:4000,s:e.s,safe:NW.sf&&Date.now()-NW.sf.t<2e4?t=>{const i=Math.round((t+(Date.now()-NW.sf.t)/1e3)/10);const j=Math.min(i,NW.sf.L.length-1);return Math.min(NW.sf.L[j]??0,NW.sf.G[j]??0)<2?1:0}:null}};
const nwMe=()=>({x:live.pos[0],z:live.pos[1],h:live.H||0,v:live.mv?.v??live.tas/3.6,hd:live.mv?.hd??live.hd});
/* gefaehrliche Stellen auf dem Weg des Ziels meiden */
async function nwSafe(T){if(NW.b)return;NW.b=1;try{const p=[];for(let t=0;t<=Math.min(300,ICP.eta(T));t+=10)p.push([...ICP.at(T,t),5000,null]);const n=p.length;for(let i=0;i<n;i++)p.push([p[i][0],p[i][1],null,50]);if(live.pos)p.push([...live.pos,5000,null]);if(p.length){const r=await ask('look',{st:st(),p});if(NW.on){NW.hi=r.length>2*n?r[2*n].l<2:0;NW.sf={t:Date.now(),L:r.slice(0,n).map(q=>q.l),G:r.slice(n,2*n).map(q=>q.l)}}}}catch(e){console.error(e)}NW.b=0}
/* Startplaetze fuer jemanden, der gerade nicht fliegt */
const nwStarts=(lk,cv)=>ownFields(cv).filter(q=>!lk.includes(q.i)).map(({o,i})=>({i,x:o.x,z:o.z}));
function nwPlan(){const T=nwT(),n=NW.on;if(!n||!T||!S.p||!loaded[S.map])return;const now=Date.now();if(now-NW.at<1500)return;NW.at=now;if(!busy)nwSafe(T);
  const team=TM.room&&TM.mem.length>1&&TM.up!==0;
  if(team&&!tmLead()&&TM.plan?.nk&&tmSame()&&srv()-TM.plan.nk.at<2e4){NW.r={L:TM.plan.nk.o,E:ICP.eta(T)};return nwDraw()}
  const g=nwGear(),self=live.pos?{id:TM.id||'ich',air:1,me:nwMe(),p:nwP(S.p,g.ld,g.R)}:null,L=self?[self]:[];
  /* tot oder am Boden: das eigene Flugzeug und die aus der Garage, jedes ab seinen freien Feldern */
  if(!self){let b=null;for(const u of [...new Set([S.p,...GA])].filter(u=>P[u]?.lo_&&!P[u].nk&&erasFor(P[u].br).includes(S.era)).slice(0,14)){const a=asPlane(u,()=>lo('air')),R=a?Math.max(0,...a.w.filter(([b])=>W[b].k.startsWith('aam')).map(([b])=>ICP.range(W[b].k,W[b].r))):0;if(!R)continue;const q=ICP.assign([{id:'x',air:0,p:nwP(u,0,R),starts:nwStarts(lkNow(u),P[u].cv)}],T)[0];if(q.r==='int'&&(!b||q.t<b.q.t-(u===S.p?-15:15)))b={u,q,R}}
    NW.gnd=b;if(b)L.push({id:TM.id||'ich',air:0,p:nwP(b.u,0,b.R),starts:nwStarts(lkNow(b.u),P[b.u].cv)})}
  if(team&&tmLead())for(const m of TM.mem){const s=m.state;if(m.id===TM.id||m.map!==S.map||m.side!==S.side||m.age>20||!P[s?.u])continue;if(P[s.u].nk)continue;
    L.push(s.a&&s.x!=null?{id:m.id,air:1,me:{x:s.x,z:s.z,h:s.h||0,v:(s.v||0)/3.6,hd:s.d==null?null:s.d*rad},p:nwP(s.u,s.ld||0,s.wr||700)}:{id:m.id,air:0,p:nwP(s.u,0,s.wr||700),starts:nwStarts(s.lk||[],P[s.u].cv)})}
  const o=L.length?ICP.assign(L,T):[];NW.r={L:o,E:ICP.eta(T)};
  if(team&&tmLead()){NW.pk={x:Math.round(T.x),z:Math.round(T.z),v:Math.round(T.v),d:Math.round(T.hd/rad),g:n.g,s:n.sure,at:Math.round(srv()),o:o.map(q=>({id:q.id,r:q.r,u:q.u==null?null:Math.round(q.u),t:q.t==null?null:Math.round(q.t),j:q.j||0,sp:q.sp}))};TM.plan=TM.send={...(TM.plan||{map:S.map,side:S.side,foe:S.foe,era:S.era,at:Math.round(srv()),o:[],s:[]}),nk:NW.pk};TM.next=Math.min(TM.next,now+1500)}
  nwDraw()}
/* was ich jetzt tun soll, aus der aktuellen Lage */
function nwMine(){const r=NW.r?.L.find(q=>q.id===(TM.id||'ich')),T=nwT();if(!r||!T)return null;const e={r:r.r,j:r.j,sp:r.sp,t:r.t,E:ICP.eta(T),T};if(!live.pos||!live.mv||!/int|cut|cov/.test(r.r))return e;
  const g=nwGear(),me=nwMe(),pl=NW.pk||TM.plan?.nk,aim=r.r==='cut'&&r.u!=null&&pl?Math.max(0,r.u-(srv()-pl.at)/1e3):r.r==='cut'&&r.u!=null?r.u:0,q=ICP.best(me,T,nwP(S.p,g.ld,g.R),Math.min(aim,e.E*.85)),d=Math.hypot(T.x-me.x,T.z-me.z);
  /* nah dran direkt auf das Ziel, sonst auf den Treffpunkt */
  const p=q.ok&&d>g.R*1.15?[q.x,q.z]:[T.x,T.z];return{...e,ok:q.ok,j:q.j,rk:q.rk,t:q.ok?q.t:null,hd:bear(p[0],p[1]),d,R:g.R,in:d<g.R*.9,p,...(()=>{const i=q.ok&&NW.sf?Math.min(NW.sf.L.length-1,Math.round((q.u+(Date.now()-NW.sf.t)/1e3)/10)):-1,lo_=i>=0&&NW.sf.L[i]>=2&&NW.sf.G[i]<2;return{lo:lo_?1:0,alt:!lo_&&NW.hi&&(live.H||0)<4200&&d>g.R?5000:null}})()}}

/* ---------- Ansagen und Anzeige ---------- */
function nwSay(ids,prio,tone_){if(live.mode==='off'&&live.tv==='off')return;snd.vol=live.vol;const tn=live.mode==='tones'||live.mode==='off';if(tone_)play([tone_],prio);if(tn)return;const c=style()==='codes',L=ids.filter(Boolean).map(i=>/_/.test(i)?i:(c?'x_':'w_')+i);if(L.length)setTimeout(()=>speak(L,prio,null),tone_?750:0)}
const nwFor=s=>s>=100?_t(`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')} min`,`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')} min`):`${Math.max(0,Math.round(s/5)*5)} s`;
const nwWhere=()=>{const g=NW.on?.g;return g!=null&&objs()[g]?oname(objs()[g]):''};
const nwBusy=()=>!!NW.on&&!!live.pos&&/int|cut|cov|out/.test(NW.r?.L.find(q=>q.id===(TM.id||'ich'))?.r||'');
/* ersetzt die normale Kursansage, solange man abfaengt. true: heute nichts anderes sagen */
function nwGuide(){if(!NW.on)return false;const q=nwMine(),A=NW.said,now=Date.now();if(!q||!live.pos||!live.mv||live.mv.v<60)return false;
  if(A.r!==q.r){if(now-NW.on.t0<2500)return true;A.r=q.r;nwSay([q.r],3,q.r==='go'?null:'team_new');A.t=now;return q.r!=='go'}if(q.r==='go'||q.r==='out')return q.r==='out';
  if(q.j&&!A.j&&now-A.t>1800){A.j=1;A.t=now;nwSay(['jet'],4,null);return true}
  if(q.in&&!A.in){A.in=1;A.t=now;nwSay(['fire'],4,'team_go');return true}if(!q.in)A.in=0;
  /* Zonenwarnung hat Vorrang */
  if(gd.adv||q.hd==null)return true;const t=turnTo(q.hd),m=A.hd==null?99:Math.abs(((q.hd-A.hd)%360+540)%360-180),s=now-(A.h||0);if(now-A.t>2200&&s>5e3&&(A.hd==null||Math.abs(t)>10&&(m>10||s>12e3))){A.h=A.t=now;A.hd=q.hd;const c=style()==='codes';if(live.mode==='tones'){if(Math.abs(t)>10)play([t>0?'turn_right':'turn_left'],2)}else nwSay([Math.abs(t)>10?(c?'c_':'v_')+(t>0?'right':'left'):c?'k_hold':'n_hdg',hdId(q.hd),...(q.alt?altIds({a:q.alt}):q.lo&&live.agl>120?altIds({g:50}):[])],3,null)}return true}
function nwHud(){const n=NW.on;if(!n||!live.pos)return[];const q=nwMine(),w=nwWhere(),L=[];if(!q){L.push([_t('☢ Gegner-Nuke! Tipp sie auf der Karte an oder markier sie im Spiel','☢ Enemy nuke! Tap it on the map or mark it in game'),'go hot']);return L}
  L.push([(n.sure?_t('☢ Gegner-Nuke','☢ Enemy nuke'):_t('☢ Gegner-Nuke, vermutet','☢ Enemy nuke, suspected'))+(w?_t(` auf ${w}, Abwurf in ${nwFor(q.E)}`,` heading for ${w}, release in ${nwFor(q.E)}`):''),'go hot']);
  if(q.r==='go')L.push([_t('Du kommst nicht rechtzeitig hin. Weiter mit deinem Auftrag','You cannot get there in time. Carry on with your task')]);
  else if(q.r==='out')L.push([_t(`Weg von ${w||'hier'}, mindestens 5 km Abstand`,`Get away from ${w||'here'}, at least 5 km`),'go']);
  else{if(q.j)L.push([_t('Bodenwaffen jetzt abwerfen, du bist zu langsam','Drop your ground weapons now, you are too slow'),'go hot']);if(q.hd!=null){const t=turnTo(q.hd),k=HD(Math.round(q.hd/5)*5%360);
    L.push([(live.here?.l>=2&&gd.adv?_t('Danach ','Then '):'')+`${NWR[q.r]}: `+(Math.abs(t)>8?_t(`${t>0?'rechts':'links'} auf Kurs ${k}`,`${t>0?'right':'left'} to heading ${k}`):_t(`Kurs ${k} halten`,`hold heading ${k}`))+(q.alt?_t(`, hoch auf ${nf(q.alt)} m`,`, climb to ${nf(q.alt)} m`):q.lo?_t(', tief bleiben',', stay low'):'')+_t(', Nachbrenner',', afterburner'),'go']);
    L.push([(q.in?_t(`In Reichweite, schießen. ${clockT(q.T.x,q.T.z)} Uhr, ${km(q.d)}`,`In range, fire. ${clockT(q.T.x,q.T.z)} o'clock, ${km(q.d)}`):_t(`Ziel ${clockT(q.T.x,q.T.z)} Uhr, ${km(q.d)}, schießen ab ${km(q.R)}`,`Target ${clockT(q.T.x,q.T.z)} o'clock, ${km(q.d)}, fire from ${km(q.R)}`))+(q.T.s>4?_t(', Position geschätzt',', position estimated'):'')]);if(!q.ok)L.push([_t('Es wird knapp, volle Leistung','It will be close, full power')]);if(q.rk)L.push([_t('Achtung, der Treffpunkt liegt in der roten Zone','Careful, the meeting point is inside the red zone')])}}
  return L}
function nwText(){const n=NW.on,q=nwMine(),w=nwWhere(),K=[],p=t=>K.push(el('p',{},t));if(n.x==null){p(_t('Tipp das Flugzeug auf der Karte an oder markier es im Spiel mit der Mitteltaste. Noch zeigt die Karte kein Gegnerflugzeug.','Tap the aircraft on the map or mark it in game with the middle mouse button. The map shows no enemy aircraft yet.'));return K}
  const e=nwEst();K.push(el('p',{class:'tmc'},w?_t(`${w}, Abwurf in etwa ${nwFor(q?.E??ICP.eta(nwT()))}`,`${w}, release in about ${nwFor(q?.E??ICP.eta(nwT()))}`):_t('Fliegt gerade auf kein Flugfeld zu','Not heading for an airfield right now')));
  if(e.s>4)K.push(el('p',{class:'mu'},_t(`Seit ${Math.round(e.s)} s nicht mehr zu sehen, die Position ist geschätzt.`,`Not seen for ${Math.round(e.s)} s, the position is an estimate.`)));
  if(!n.sure)p(_t('Welches Flugzeug es ist, ist nur vermutet. Tipp auf der Karte das richtige an oder markier es im Spiel mit der Mitteltaste.','Which aircraft it is, is only a guess. Tap the right one on the map or mark it in game with the middle mouse button.'));
  if(!q){if(!live.pos)p(_t('Von keinem freien Flugfeld kommst du rechtzeitig hin.','You cannot get there in time from any available airfield.'));return K}
  if(!live.pos){const b=NW.gnd,sp=q.sp!=null&&objs()[q.sp];if(/int|cut|cov/.test(q.r)&&sp){const u=b?.u||S.p,l=asPlane(u,()=>lo('air'));K.push(el('p',{},el('b',{},_t(`Starte sofort mit ${P[u].n} auf ${oname(sp)}.`,`Take off right now with ${P[u].n} from ${oname(sp)}.`))));if(l)p(_t('Nur Luftkampf: ','Air combat only: ')+l.w.map(([w,n])=>`${n}× ${W[w].n}`).join(', '))}else p(_t('Du kommst vom Boden aus nicht mehr rechtzeitig hin.','You cannot get there in time from the ground.'));if(w)p(_t(`Starte nicht auf ${w}.`,`Do not spawn at ${w}.`));return K}
  for(const [t] of nwHud().slice(1))p(t+'.');return K}
function nwBox(){const n=NW.on;if(!n)return null;const nm=id=>TM.mem.find(m=>m.id===id)?.name||'Pilot',o=(NW.r?.L||[]).filter(q=>q.id!==(TM.id||'ich')&&q.r!=='go');
  const by={icon:_t('Auf der Karte im Spiel markiert.','Marked on the in-game map.'),log:_t('Im Kampfprotokoll steht ein gegnerisches ☢-Flugzeug.','The combat log shows an enemy ☢ aircraft.'),chat:_t('Jemand warnt im Teamchat.','Someone warns in team chat.'),me:null,mate:_t('Ein Mitspieler hat sie gemeldet.','A teammate reported it.')}[n.by];
  return el('div',{class:'fell nuke',id:'nw',role:'alert'},el('b',{},n.sure?_t('☢ Gegnerische Atombombe','☢ Enemy nuke'):_t('☢ Gegnerische Atombombe, Flugzeug vermutet','☢ Enemy nuke, aircraft guessed')),by?el('p',{class:'mu'},by):null,...nwText(),o.length?el('ul',{class:'tl kl'},o.map(q=>el('li',{},el('b',{},nm(q.id)),el('span',{},NWR[q.r]+(q.j?_t(', Bodenwaffen weg',', drop ground weapons'):'')+(q.sp!=null&&objs()[q.sp]?_t(`, Start ${oname(objs()[q.sp])}`,`, spawn at ${oname(objs()[q.sp])}`):''))))):null,
    el('div',{class:'row'},el('button',{type:'button',class:'btn',on:{click:()=>{NW.hit=0;nwEnd('down')}}},_t('Abgeschossen','Shot down')),el('button',{type:'button',class:'btn',on:{click:()=>nwEnd('me')}},_t('Fehlalarm','False alarm'))))}
let nwSig='';
function nwDraw(){if(held&&Date.now()-held<5e3)return;const a=$('#nw'),R=$('#right');if(!NW.on){a?.remove();nwSig='';return}if(!R||S.view!=='plan')return;const b=nwBox(),s=b.textContent;if(a&&s===nwSig)return;nwSig=s;if(a)a.replaceWith(b);else R.querySelector('.rtabs')?.after(b)}
/* Knopf im Live-Reiter */
const nwBtn=()=>!live.on||!live.map||NW.on?null:el('div',{class:'warnm'},el('b',{},_t('Gegnerische Atombombe','Enemy nuke')),el('p',{class:'mu',style:'margin:6px 0 8px'},_t('Meldet das Spiel eine und die Seite reagiert nicht von selbst, drück hier oder im Kartenfenster auf ☢. Dann das Flugzeug antippen oder im Spiel mit der Mitteltaste markieren.','If the game announces one and the site does not react by itself, press here or ☢ in the map window. Then tap the aircraft or mark it in game with the middle mouse button.')),el('button',{type:'button',class:'btn',on:{click:()=>{sndInit();nwStart('me')}}},_t('☢ Gegner-Nuke melden','☢ Report enemy nuke')));
/* Klick auf ein Gegnerflugzeug */
function nwHitAt(x,y){if(!live.on||live.map!==S.map)return null;let b=null,bd=16;for(const q of live.o){if(!q.foe||q.type!=='aircraft'||!q.tr)continue;const d=Math.hypot(X(q.x)-x,Z(q.z)-y);if(d<bd){bd=d;b=NW.tr.find(t=>t.id===q.tr)}}return b}
function nwClick(x,y){const t=nwHitAt(x,y);if(!t)return false;if(NW.on){nwPick(t);return true}const T=$('#tip');openTip={x:t.x,z:t.z,gv:1};T.replaceChildren(el('h3',{},_t('Gegnerflugzeug','Enemy aircraft')),el('p',{class:'mu'},t.ok?_t(`Etwa ${nf(Math.round(t.v*3.6/50)*50)} km/h, Kurs ${HD(Math.round((t.hd/rad+360)%360))}`,`About ${nf(Math.round(t.v*3.6/50)*50)} km/h, heading ${HD(Math.round((t.hd/rad+360)%360))}`):_t('Tempo wird gemessen','Measuring speed')),el('div',{class:'row'},el('button',{type:'button',class:'btn pri',on:{click:()=>{closeTip();sndInit();nwPick(t)}}},_t('☢ Das ist eine Atombombe','☢ This is a nuke'))));
  T.hidden=false;T.classList.add('open');T.style.left=Math.max(6,Math.min(CW-T.offsetWidth-6,x+18))+'px';T.style.top=Math.max(6,Math.min(CH-T.offsetHeight-6,y-T.offsetHeight/2))+'px';return true}
function paintNuke(){const n=NW.on,T=n&&live.map===S.map?nwT():null;if(!T)return;const x=X(T.x),y=Z(T.z),q=nwMine(),ln=(a,b,c,w,d)=>{for(const [k,l] of[['#0c1216cc',w+3],[c,w]]){cx.strokeStyle=k;cx.lineWidth=l;cx.setLineDash(d);cx.beginPath();cx.moveTo(...a);cx.lineTo(...b);cx.stroke()}cx.setLineDash([])};
  if(T.g){ln([x,y],[X(T.g[0]),Z(T.g[1])],'#ffe04a',2.4,[9,6]);cx.strokeStyle='#ffe04a';cx.lineWidth=2.5;cx.beginPath();cx.arc(X(T.g[0]),Z(T.g[1]),20,0,7);cx.stroke()}
  if(live.pos&&q?.p){const a=[X(live.pos[0]),Z(live.pos[1])],b=[X(q.p[0]),Z(q.p[1])];ln(a,b,'#7fe9ff',3,[]);if(!q.in){for(const [c,w] of[['#0c1216',6],['#7fe9ff',2.6]]){cx.strokeStyle=c;cx.lineWidth=w;cx.beginPath();cx.moveTo(b[0]-9,b[1]-9);cx.lineTo(b[0]+9,b[1]+9);cx.moveTo(b[0]+9,b[1]-9);cx.lineTo(b[0]-9,b[1]+9);cx.stroke()}txt(NWR[q.r],b[0],b[1]+22,'#c9f6ff',600,13)}}
  for(const [c,w] of[['#0c1216',7],['#ffe04a',3]]){cx.strokeStyle=c;cx.lineWidth=w;cx.setLineDash(T.s>4||!n.sure?[5,5]:[]);cx.beginPath();cx.arc(x,y,17,0,7);cx.stroke()}cx.setLineDash([]);txt(_t(n.sure?'Nuke':'Nuke?',n.sure?'Nuke':'Nuke?')+(T.s>4?_t(' (geschätzt)',' (estimated)'):''),x,y-29,'#ffe04a',600,14)}
/* fuer Mitspieler */
const nwState=()=>{const n=NW.on;return n&&n.x!=null&&n.by!=='mate'&&Date.now()-n.t<15e3?[Math.round(n.x),Math.round(n.z),Math.round(n.v),Math.round(n.hd/rad),n.sure,Math.round(srv()-(Date.now()-n.t))]:null};
/* TM.plan des Commanders loest den Alarm auch bei allen anderen aus */
function nwTeam(){const k=TM.plan?.nk;/* der Commander hat ihn beendet */if(!k&&NW.had&&NW.on&&!tmLead()&&TM.plan){NW.had=0;nwEnd('weg');return}NW.had=k&&NW.on?1:0;if(!k||tmLead()||!tmSame()||srv()-k.at>15e3)return;if(!NW.on){nwStart('mate',{x:k.x,z:k.z,v:k.v,hd:k.d*rad,sure:k.s});if(NW.on)NW.on.id=nwNear(k.x,k.z)?.id??null}else if(!NW.on.sure&&k.s){NW.on.sure=1;NW.on.id=nwNear(k.x,k.z)?.id??NW.on.id}}
const nwClear=()=>{NW.on=null;NW.tr=[];NW.r=NW.pk=NW.sf=null;NW.mute=0;NW.hit=0;NW.pt=null;NW.ch=null};
