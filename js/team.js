'use strict';
/* Zusammen spielen: Teams bilden oder automatisch finden, der Commander verteilt Rollen und Zeiten (plan.js, eigener Rechner).
   Gesendet wird erst nach Zustimmung. Ohne /api/team (z. B. GitHub Pages) zeigt der Reiter nur den Link zur anderen Fassung */
const TM={open:0,on:0,name:'',id:'',key:'',follow:1,up:/\.github\.io$/.test(location.hostname)?0:null,room:null,mem:[],near:[],off:0,err:'',b:0,pb:0,next:0,ov:{},tg:{},slots:{},plan:null,send:null,done:'',mine:null,said:{},inv:'',mk:[]};
try{const s=JSON.parse(localStorage.getItem('nefp-team')||'{}');for(const k of['open','on','name','id','key','follow'])if(k in s)TM[k]=s[k]}catch(e){}
{const c=(new URLSearchParams(location.search).get('team')||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);if(c.length===6){TM.inv=c}}
addEventListener('DOMContentLoaded',()=>{if(TM.inv){S.tab='team';if(S.p)drawRight();else tmInvite()}setInterval(tmTick,1000)});
const tmSave=()=>{try{localStorage.setItem('nefp-team',JSON.stringify({open:TM.open,on:TM.on,name:TM.name,id:TM.id,key:TM.key,follow:TM.follow}))}catch(e){}};
const srv=()=>Date.now()+TM.off,tmLead=()=>!!TM.room&&TM.room.lead===TM.id,tmMe=()=>TM.mem.find(m=>m.id===TM.id);
const ROLN={sat:_t('Sättigen','Saturate'),strike:_t('Angreifen','Strike'),sead:_t('Radar ausschalten','Kill the radar'),bait:_t('Ködern','Bait'),cover:_t('Decken','Cover')};
const TERR={kein_team:_t('Dieses Team gibt es nicht mehr. Prüf den Code.','This team no longer exists. Check the code.'),voll:_t('Das Team ist voll (32 Spieler).','The team is full (32 players).'),weg:_t('Der Spieler ist gerade nicht mehr da.','That player is no longer there.')};
const tmPlane=u=>P[u]?.n||_t('noch kein Flugzeug','no aircraft yet');

/* ---------- Abgleich mit dem Server ---------- */
/* Spielernamen dieses Gefechts als Pruefwerte. Wer im selben Gefecht ist, hat dieselben */
async function tmMarks(){if(!live.on||!live.raw.length)return[];let i=live.raw.length-1;while(i>0&&!(live.raw[i-1].time>live.raw[i].time+30))i--;const N=new Set;for(const q of live.raw.slice(i))for(const m of String(q.msg||'').replace(/[\u200b\t]/g,' ').matchAll(/(\S+) \([^()]+\)/g))N.add(m[1]);
  const L=[...N].slice(-40),sig=S.map+L.join();if(TM.mkS===sig)return TM.mk;const d=new Date(srv()).toISOString().slice(0,10);
  TM.mk=await Promise.all(L.map(async n=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`${d}|${S.map}|${n}`)))].slice(0,6).map(b=>b.toString(16).padStart(2,'0')).join('')));TM.mkS=sig;return TM.mk}
function tmState(){const p=live.on&&ok()&&live.map===S.map?live.pos:null;return{u:S.p||null,x:p?.[0],z:p?.[1],h:live.H??undefined,v:p?live.tas:undefined,d:p&&live.hd!=null?live.hd/rad:undefined,a:p?1:0,f:live.g?.min??undefined}}
async function tmSync(op='sync',arg=null){if(!TM.up&&TM.up!==null)return;if(TM.b){if(op!=='sync')setTimeout(()=>tmSync(op,arg),400);return}TM.b=1;
  if(!TM.id||!TM.key){TM.id=crypto.randomUUID();TM.key=[...crypto.getRandomValues(new Uint8Array(24))].map(b=>b.toString(16).padStart(2,'0')).join('');tmSave()}
  const plan=TM.send;try{const r=await fetch('/api/team',{method:'POST',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(12000),body:JSON.stringify({id:TM.id,key:TM.key,op,arg,name:TM.name||live.me||'Pilot',map:S.map,side:S.side,open:!!TM.open,marks:TM.open?await tmMarks():[],state:tmState(),plan:tmLead()?plan:null})});
    if(r.status===404||r.status===405){TM.up=0;throw 0}if(!r.ok)throw 1;const d=await r.json();TM.up=1;TM.err=d.err?TERR[d.err]||'':'';TM.off=TM.off?TM.off*.8+(d.now-Date.now())*.2:d.now-Date.now();
    if(plan===TM.send)TM.send=null;const was=TM.room?.code;TM.room=d.room;TM.mem=d.members;TM.near=d.near;if(was&&was!==d.room?.code){TM.ov={};TM.tg={};TM.slots={};TM.plan=null;TM.mine=null;TM.done='';TM.roleSaid=''}
    if(!d.room){TM.plan=null;TM.mine=null}else if(!tmLead()||!TM.plan)TM.plan=d.room.plan;if(TM.on!==(d.room&&!d.room.auto?1:0)){TM.on=d.room&&!d.room.auto?1:0;tmSave()}
    if(d.room&&d.room.code!==TM.hi&&TM.mem.length>1){TM.hi=d.room.code;if(live.pos){live.msg={text:_t(`Team mit ${TM.mem.filter(m=>m.id!==TM.id).map(m=>m.name).join(', ')}.`,`Team with ${TM.mem.filter(m=>m.id!==TM.id).map(m=>m.name).join(', ')}.`),prio:1,t:Date.now()};teamCall('join',1,'connected')}}
    {const l=tmLead()&&TM.mem.length>1;if(l&&TM.wasLead===0)teamCall('lead',2,'team_new');if(TM.room&&TM.mem.length>1)TM.wasLead=l?1:0}
    tmApply()}catch(e){if(TM.up!==0)TM.err=_t('Der Teamserver antwortet gerade nicht. Ich versuche es weiter.','The team server is not answering right now. Still trying.')}
  TM.b=0;TM.next=Date.now()+(TM.err&&!TM.room?15e3:TM.mem.length>1?2500:TM.room?6e3:12e3);tmBox();draw()}
const tmActive=()=>TM.up!==0&&(TM.on||TM.room||TM.open&&live.on&&ok()&&live.map);
/* laeuft auch im Hintergrund, weil hud() vom Takt der Live-Verbindung kommt */
function tmTick(){if(!D||!S.map)return;const m=live.on&&live.key?live.key+(live.mid||0):'';if(TM.room?.auto&&TM.match&&m!==TM.match){TM.match=m;tmSync('leave');return}if(m)TM.match=m;
  if(tmActive()&&Date.now()>=TM.next&&!TM.b)tmSync();if(tmLead()&&TM.mem.length>1)tmPlan();tmCall()}

/* ---------- Commander: Rollen und Zeiten ---------- */
let tw=null;function tmWorker(){if(tw)return tw;const w=new Worker('js/engine.js'+VER),q={};let n=0;w.onmessage=e=>{const a=q[e.data.id];delete q[e.data.id];e.data.err?a[1](new Error(e.data.err)):a[0](e.data.r)};
  const go=(op,a)=>new Promise((r,j)=>{const id=++n;q[id]=[r,j];w.postMessage({op,id_:id,...a})});tw={maps:{},go,init:go('init',{data:{maps:D.maps,eras:D.eras,comps:D.comps,aa:D.aa}})};return tw}
async function tmEngine(id){const w=tmWorker();await w.init;await(w.maps[id]||=(async()=>{const h=await loadImg(`data/h_${id}.webp${VER}`),x=el('canvas',{width:2048,height:2048}).getContext('2d',{willReadFrequently:true});x.drawImage(h,0,0);await w.go('map',{id,rgba:x.getImageData(0,0,2048,2048).data})})());return w}
const tmFoe=i=>i!=null&&objs()[i]&&objs()[i].t!==cfg().team&&!S.dead.includes(i);
async function tmPlan(){if(TM.pb||!S.p||busy)return;const M=TM.mem.filter(m=>m.map===S.map&&m.side===S.side&&m.age<30&&P[m.state?.u]?.lo_);if(M.length<2)return;
  const sig=JSON.stringify([S.map,S.side,S.foe,S.era,S.phase,S.oi,S.dead.length,TM.ov,TM.tg,M.map(m=>[m.id,m.state.u,m.state.a])]),now0=Date.now();if(sig===TM.psig&&now0-TM.pat<10e3||now0-(TM.pat||0)<2500)return;TM.pb=1;TM.psig=sig;TM.pat=now0;
  try{flId();const w=await tmEngine(S.map);await flTo(w);const me=M.find(m=>m.id===TM.id)||M[0],dist=(a,b)=>a.state.x==null||b.state.x==null?0:Math.hypot(a.state.x-b.state.x,a.state.z-b.state.z),L=[me,...M.filter(m=>m!==me).sort((a,b)=>dist(a,me)-dist(b,me))];
    const O=objs(),used=new Set,out=[],s=[];let k=0,g=0;
    for(const n of TEAM.groups(L.length)){const G=L.slice(k,k+n);k+=n;let oi=tmFoe(TM.tg[g])?TM.tg[g]:g===0&&tmFoe(S.oi)?S.oi:(ranks.find(q=>!used.has(q.oi)&&tmFoe(q.oi)&&!/^(cover|spaa|strong)$/.test(O[q.oi].k))||{}).oi;if(oi==null){g++;continue}used.add(oi);
      const old=TM.slots[g],key=oi+G.map(m=>m.id+m.state.u).join()+G.map(m=>TM.ov[m.id]||'').join(),t0=srv();
      /* kurz vor dem Angriff wird nichts mehr umgestellt */
      if(old&&old.key===key&&old.at&&t0>old.at-45e3&&t0<old.at+40e3){old.s.lock=1;out.push(...old.o);s.push(old.s);g++;continue}
      const e=await w.go('team',{st:{...st(),spawn:null,from:null},oi,list:G.map(m=>({id:m.id,...asPlane(m.state.u,()=>({P:params(),roles:roleSet()})),from:m.state.a&&m.state.x!=null?[m.state.x,m.state.z]:null}))});if(!tmLead()||!O[oi])return;
      const ov={};G.forEach(m=>{if(TM.ov[m.id])ov[m.id]=TM.ov[m.id]});let a=TEAM.assign(e,ov);if(old&&old.key===key){const b=TEAM.assign(e,old.rol);if(b.s>a.s-.06)a=b}
      const air=G.some(m=>m.state.a),vel=m=>Math.max(m.state.a&&m.state.v||0,P[m.state.u].v0*.85)/3.6;let T=20;
      const o=a.w.map(q=>{const m=G.find(m=>m.id===q.m.id),fl=TEAM.fly(q.o),bp=q.r==='bait'?e.bait:null,way=q.o?q.o.way:Math.hypot((bp?bp[0]:O[oi].x)-(m.state.x??O[oi].x),(bp?bp[1]:O[oi].z)-(m.state.z??O[oi].z)),eta=way/vel(m)+(m.state.a?0:75),rel=Math.round(q.e-fl);if(q.r!=='cover')T=Math.max(T,eta-rel+15);
        const lw=q.o&&asPlane(m.state.u,()=>strike(lo(famKey(q.o.f,roleOf(O[oi].k),band(O[oi])))));
        return{id:m.id,r:q.r,g,oi,x:Math.round(O[oi].x),z:Math.round(O[oi].z),t:'',f:q.o?q.o.f:null,n:q.o?q.o.n:null,w:q.o?lw?.n||'':'',d:q.o?Math.round(q.o.d):null,e:rel,bx:bp?bp[0]:null,bz:bp?bp[1]:null,bh:bp?bp[2]:null,bs:bp?String(bp[3]):'',k:q.o?q.o.l:null}});
      let at=air?Math.round(srv()+T*1e3):null;if(at&&old&&old.key===key&&old.at>srv()&&Math.abs(at-old.at)<20e3)at=old.at;
      const sl={g,at,lock:0,p:a.p};TM.slots[g]={key,at,o,s:sl,rol:Object.fromEntries(o.map(q=>[q.id,q.r]))};out.push(...o);s.push(sl);g++}
    for(const x in TM.slots)if(+x>=g)delete TM.slots[x];
    TM.plan=TM.send={map:S.map,side:S.side,foe:S.foe,era:S.era,at:Math.round(srv()),o:out,s};TM.next=0;tmApply();tmBox();draw()
  }catch(e){console.error('Teamplan:',e)}finally{TM.pb=0}}

/* ---------- Eigener Auftrag ---------- */
function tmFind(q){const O=objs(),t=cfg().team,o=q.oi!=null&&q.oi<baseN()?O[q.oi]:null;if(o&&o.t!==t&&(o.p||Math.hypot(o.x-q.x,o.z-q.z)<3000))return q.oi;return O.map((o,i)=>({i,o,d:Math.hypot(o.x-q.x,o.z-q.z)})).filter(a=>a.o.t!==t&&a.d<1200).sort((a,b)=>a.d-b.d)[0]?.i??null}
const tmSame=()=>!!TM.plan&&TM.plan.map===S.map&&TM.plan.side===S.side&&TM.plan.foe===S.foe;
function tmApply(){const q=TM.plan?.o.find(q=>q.id===TM.id)||null;TM.mine=q;if(!q||!S.p||!tmSame())return;const k=[q.oi,q.x>>11,q.f,q.r].join();if(k===TM.done)return;
  if(live.pos&&q.r!==TM.roleSaid){TM.roleSaid=q.r;live.msg={text:_t(`Neuer Auftrag: ${ROLN[q.r]}.`,`New task: ${ROLN[q.r]}.`),prio:2,t:Date.now()};teamCall('new_'+q.r,2,'team_new')}TM.done=k;if(!TM.follow)return;
  const er=!live.on&&S.era!==TM.plan.era&&erasFor(P[S.p].br).includes(TM.plan.era)&&!tmLead();if(er)S.era=TM.plan.era;
  const i=tmFind(q);if(i==null)return;const f=q.f&&q.f!=='gun'?q.f:null;if(!er&&S.oi===i&&(S.fam===f||S.force===f||!f))return;if(S.oi!==i&&tmLead()&&q.g===0)return;S.oi=i;S.force=f;S.role=null;closeTip();refresh(S.tab==='team'||S.live)}
/* Sekunden bis zum Ausloesen (bzw. bis zum Koeder) */
const tmLeft=q=>{const s=q&&TM.plan?.s.find(s=>s.g===q.g);return s?.at?(s.at+q.e*1e3-srv())/1e3:null};
const tmT=s=>s>=100?_t(`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')} min`,`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')} min`):`${Math.max(0,Math.ceil(s))} s`;
const tmWho=(q,r)=>TM.plan.o.filter(a=>a.g===q.g&&a.r===r&&a.id!==q.id).map(a=>TM.mem.find(m=>m.id===a.id)?.name||'Pilot').join(', ');
/* restlicher Weg auf der eigenen Route bis zum Ausloesepunkt, sonst Luftlinie. Ohne Route gibt es nur die Warnung "zu spaet" */
function tmWay(q){const [mx,mz]=live.pos,b=q.r==='bait'&&q.bx!=null,air=Math.max(0,Math.hypot((b?q.bx:q.x)-mx,(b?q.bz:q.z)-mz)-(b?0:q.d||0)),r=routes[S.mode];if(b)return[air,1];if(!r||r.oi!==S.oi||r.oi!==tmFind(q))return[air,0];
  const L=[...r.inn.map(p=>[p.x,p.z]),[r.rel.x,r.rel.z]];let best=1e9,rest=0,tail=0;for(let i=L.length-2;i>=0;i--){const [ax,az]=L[i],[bx,bz]=L[i+1],dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz),u=len?Math.max(0,Math.min(1,((mx-ax)*dx+(mz-az)*dz)/len/len)):0,d=Math.hypot(ax+dx*u-mx,az+dz*u-mz);if(d<best){best=d;rest=d+len*(1-u)+tail}tail+=len}return best<12000?[rest,1]:[air,0]}
/* Sekunden zu spaet (>0) oder zu frueh (<0), 0 passt */
function tmDiff(q,left){if(!live.pos||live.mv?.v<60||left<13||q.r==='cover')return 0;const [d,sure]=tmWay(q),n=d/Math.max(150,live.tas/3.6);return n-left>12?n-left:sure&&n<left-25?n-left:0}
function tmPace(q,left){const p=tmDiff(q,left);return p>0?_t(`Zu spät dran, etwa ${Math.round(p)} s. Mehr Tempo`,`Running late by about ${Math.round(p)} s. Speed up`):p<0?_t(`Etwa ${Math.round(-p/5)*5} s zu früh. Außerhalb der roten Zone warten`,`About ${Math.round(-p/5)*5} s early. Hold outside the red zone`):''}
function tmHud(){const q=TM.mine;if(!q||!tmSame()||!live.pos)return[];const s=tmLeft(q);if(s==null||s<-45)return[];const n=ROLN[q.r],L=[],w=q.w?`${q.n}× ${q.w}`:'';
  if(q.r==='cover')L.push([_t('Team: Decken, Jäger fernhalten','Team: cover, keep fighters away')]);
  else if(q.r==='bait')L.push([s>0?_t(`Team: Ködern in ${tmT(s)}`,`Team: bait in ${tmT(s)}`):s>-40?_t('Jetzt anlocken. Startet eine Rakete, sofort abdrehen und tief','Draw fire now. If a missile launches, turn away and get low'):_t('Ködern fertig, raus','Baiting done, get out'),s<12?'go':null]);
  else L.push([s>0?_t(`Team: ${n}, auslösen in ${tmT(s)}`,`Team: ${n}, release in ${tmT(s)}`):s>-8?_t(`JETZT auslösen${w?': '+w:''}`,`Release NOW${w?': '+w:''}`):_t('Abdrehen, tief nach Hause','Break off, go home low'),s<12?'go':null]);
  const p=tmPace(q,s);if(p)L.push([p]);return L}
function tmCall(){teamGuide()}

/* ---------- Karte ---------- */
function paintTeam(){if(!TM.room)return;const nm=id=>TM.mem.find(m=>m.id===id);
  if(tmSame())for(const q of TM.plan.o){const m=nm(q.id),me=q.id===TM.id;if(!m)continue;const bx=q.bx!=null,x1=X(bx?q.bx:q.x),y1=Z(bx?q.bz:q.z),s=m.state;
    if(s.a&&s.x!=null&&q.r!=='cover'){cx.strokeStyle=me?'#ffffffaa':bx?'#ffd84a88':'#6fe0a088';cx.lineWidth=1.6;cx.setLineDash([4,7]);cx.beginPath();cx.moveTo(X(s.x),Z(s.z));cx.lineTo(x1,y1);cx.stroke();cx.setLineDash([])}
    if(bx){for(const [c,w] of[['#0c1216',5],['#ffd84a',2.4]]){cx.strokeStyle=c;cx.lineWidth=w;cx.beginPath();cx.arc(x1,y1,13,0,7);cx.stroke()}txt(_t('Köder: ','Bait: ')+(me?_t('du','you'):m.name),x1,y1+26,'#ffe9a0',600,13)}}
  for(const m of TM.mem){const s=m.state;if(m.id===TM.id||m.map!==S.map||m.side!==S.side||!s?.a||s.x==null)continue;const x=X(s.x),y=Z(s.z),a=((s.d||0)-90)*rad;arrow(x,y,a,14,'#0c1216');arrow(x,y,a,11,'#6fe0a0');txt(m.name,x,y-19,'#c9f7dc',600,13)}}

/* ---------- Reiter Team ---------- */
function tmInvite(){if(!TM.inv||S.p||$('#tminv'))return;$('#livenote').before(el('div',{id:'tminv',class:'tminv'},_t(`Du bist in das Team ${TM.inv} eingeladen. Such dir ein Flugzeug aus, dann kannst du beitreten.`,`You are invited to team ${TM.inv}. Pick an aircraft, then you can join.`)))}
/* Name der Stellung nach dem BR-Bereich des Commanders */
function tmName(o){const e=S.era;S.era=TM.plan?.era??e;try{return oname(o)}finally{S.era=e}}
function tmOrder(q){const O=objs(),i=tmFind(q),o=i!=null?O[i]:null,t=o?tmName(o):_t('Punkt des Commanders',"the commander's point"),w=q.w?`${q.n}× ${q.w}`:_t('Bordkanone','gun'),d=q.d!=null?km(q.d):'',L=[],W=r=>tmWho(q,r),bs=q.r==='bait'&&q.bs&&+q.bs<baseN()&&O[+q.bs]?tmName(O[+q.bs]):t;
  if(q.r==='sat')L.push(_t(`Wirf ${w} auf ${t}, alle direkt hintereinander, ab ${d}. Nichts aufsparen: Die Abwehr soll so viele Waffen gleichzeitig sehen, dass sie nicht mehr hinterherkommt.`,`Release ${w} at ${t}, all in quick succession, from ${d}. Hold nothing back: the defence should face so many weapons at once that it cannot keep up.`),W('strike')?_t(`${W('strike')} geht direkt danach rein. Zu früh oder zu spät geworfen, und die Flugabwehr schießt auf ihn.`,`${W('strike')} goes in right behind. Release too early or too late and the air defence shoots at them.`):'');
  if(q.r==='strike')L.push(_t(`Greif ${t} mit ${w} an, auslösen ab ${d}.`,`Attack ${t} with ${w}, release from ${d}.`),W('sat')?_t(`Bleib tief und außerhalb der roten Zone, bis ${W('sat')} geworfen hat. Dann ist die Abwehr mit den Waffen beschäftigt, und du gehst rein.`,`Stay low and outside the red zone until ${W('sat')} has released. The defence is then busy with those weapons, and you go in.`):W('sead')?_t(`Warte, bis ${W('sead')} die Anti-Radar-Raketen abgefeuert hat, dann rein.`,`Wait until ${W('sead')} has fired the anti-radiation missiles, then go in.`):W('bait')?_t(`${W('bait')} lenkt das Radar von der anderen Seite ab. Komm nicht aus seiner Richtung.`,`${W('bait')} distracts the radar from another side. Do not come from their direction.`):'');
  if(q.r==='sead')L.push(_t(`Schieß ${w} auf das Radar bei ${t}, ab ${d}. Danach sofort abdrehen und tief gehen.`,`Fire ${w} at the radar at ${t}, from ${d}. Then turn away at once and get low.`),_t('Triffst du das Radar, können die Werfer nicht mehr lenken.','If the radar is hit, the launchers can no longer guide.'));
  if(q.r==='bait')L.push(_t(`Flieg zum gelben Kreis auf der Karte und steig dort auf etwa ${nf(q.bh)} m. Du bist am Rand der Reichweite von ${bs}: Das Radar soll dich sehen und auf dich schießen.`,`Fly to the yellow circle on the map and climb to about ${nf(q.bh)} m there. You are at the edge of the range of ${bs}: the radar should see you and shoot at you.`),_t('Startet eine Rakete, dreh sofort weg, geh tief und wirf Düppel. Auf diese Entfernung geht ihr meist die Energie aus. Nicht näher ran.','When a missile launches, turn away at once, get low and drop chaff. At this range it usually runs out of energy. Do not go closer.'));
  if(q.r==='cover')L.push(_t(`Bleib zwischen ${t} und den gegnerischen Jägern, außerhalb der roten Zone. Halt den anderen den Rücken frei.`,`Stay between ${t} and the enemy fighters, outside the red zone. Keep the others' backs clear.`));
  return{t,L:L.filter(Boolean)}}
let tmSig='';
function tmBox(){const b=$('#team');if(!b||held&&Date.now()-held<5e3)return;const p=TM.plan,lead=tmLead(),q=TM.mine,left=q?tmLeft(q):null;
  const sig=JSON.stringify([TM.up,TM.open,TM.on,TM.err,TM.room&&[TM.room.code,TM.room.lead,TM.room.auto],TM.mem.map(m=>[m.id,m.name,m.state?.u,m.state?.a,m.map,m.side,m.age>20]),TM.near,TM.inv,TM.follow,TM.ov,TM.tg,p?.o,p?.s,p?.foe,S.map,S.side,S.foe,S.oi,live.on,live.map,left!=null&&(left>120?Math.ceil(left/10):Math.ceil(Math.max(-46,left)))]);
  if(b.children.length&&(sig===tmSig||b.contains(document.activeElement)&&/text|select/.test(document.activeElement.type)))return;tmSig=sig;const K=[el('h3',{},_t('Zusammen spielen','Play together'))],btn=(t,fn,c='')=>el('button',{class:'btn '+c,type:'button',on:{click:fn}},t);
  if(TM.up===0){K.push(el('p',{},_t('Teams brauchen den Server und gibt es deshalb nur auf der anderen Adresse dieser Seite.','Teams need the server, so they are only available at the other address of this site.')),el('p',{style:'margin-top:12px'},el('a',{class:'btn pri',href:'https://nuclear-escalation-flugplaner.vercel.app/'+(TM.inv?'?team='+TM.inv:'')},_t('Dort öffnen','Open it there'))));return b.replaceChildren(...K)}
  if(TM.err)K.push(el('p',{class:'am'},TM.err));
  const O=objs(),R=TM.room,name=m=>m.name+(m.id===TM.id?_t(' (du)',' (you)'):'');
  if(R){
    if(q&&!tmSame())K.push(el('div',{class:'say'},el('p',{},_t('Der Commander plant auf einer anderen Karte oder Seite als du.','The commander is planning on a different map or side than you.')),live.on&&live.map?null:btn(_t('Seine Einstellung übernehmen','Use their settings'),()=>{Object.assign(S,{map:p.map,side:p.side,foe:p.foe,era:p.era,oi:null,spots:[],dead:[],spawn:null,force:null});view=null;TM.done='';refresh().then(()=>{tmApply();tmBox()})})));
    else if(q){const a=tmOrder(q),s=p.s.find(s=>s.g===q.g);K.push(el('div',{class:'say tmo'},el('b',{class:'tmr'},`${ROLN[q.r]}: ${a.t}`),left!=null&&left>-45?el('p',{class:'tmc'},q.r==='cover'?null:left>0?(q.r==='bait'?_t(`Am Kreis in ${tmT(left)}`,`At the circle in ${tmT(left)}`):_t(`Auslösen in ${tmT(left)}`,`Release in ${tmT(left)}`)):q.r==='bait'?_t('Jetzt anlocken','Draw fire now'):left>-8?_t('Jetzt auslösen','Release now'):_t('Abdrehen','Break off')):left==null&&q.r!=='cover'?el('p',{class:'mu'},_t('Der Countdown startet, sobald einer von euch in der Luft ist.','The countdown starts as soon as one of you is airborne.')):null,...a.L.map(t=>el('p',{},t)),s?.p?el('p',{class:'mu'},s.p>=85?_t('Zusammen habt ihr gute Chancen (geschätzt).','Together you have good chances (estimate).'):s.p>=60?_t('Zusammen habt ihr mittlere Chancen (geschätzt).','Together you have fair chances (estimate).'):_t('Selbst zusammen wird das schwer (geschätzt). Ein anderes Ziel ist besser.','Even together this is hard (estimate). Another target is better.')):null))}
    else if(TM.mem.length>1)K.push(el('p',{},TM.mem.some(m=>m.state?.u&&P[m.state.u]?.lo_)?_t('Aufträge werden berechnet …','Calculating tasks …'):_t('Warte, bis alle ein Flugzeug gewählt haben.','Waiting for everyone to pick an aircraft.')));
    else K.push(el('p',{},_t('Du bist allein im Team. Schick den Link oder den Code weiter.','You are alone in the team. Send the link or the code.')));
    const gs=p&&tmSame()?p.s:[];
    const row=m=>{const o=tmSame()&&p.o.find(o=>o.id===m.id),s=m.state||{},off=m.map!==S.map||m.side!==S.side;return el('li',{},el('div',{class:'tmm'},el('b',{},name(m)),R.lead===m.id?el('span',{class:'tmk'},'Commander'):null,el('span',{class:'mu'},tmPlane(s.u)+(m.age>20?_t(', keine Verbindung',', no connection'):off?_t(', andere Karte oder Seite',', different map or side'):s.a?_t(', in der Luft',', airborne'):'')),o?el('span',{class:'mu'},ROLN[o.r]+(o.w?`, ${o.n}× ${o.w}`:'')):null),
      lead?el('div',{class:'tma'},el('select',{'aria-label':_t('Rolle für ','Role for ')+m.name,on:{change:e=>{if(e.target.value)TM.ov[m.id]=e.target.value;else delete TM.ov[m.id];e.target.blur();TM.pat=0;tmTick()}}},[['',_t('Rolle automatisch','Role: automatic')],...Object.entries(ROLN)].map(([v,t])=>el('option',{value:v,selected:(TM.ov[m.id]||'')===v},t))),m.id!==TM.id?btn(_t('Zum Commander machen','Make commander'),()=>tmSync('lead',m.id)):null):null)};
    if(gs.length>1){for(const s of gs){const G=p.o.filter(o=>o.g===s.g),i=G[0]&&tmFind(G[0]);K.push(el('h4',{},_t(`Gruppe ${s.g+1}: `,`Group ${s.g+1}: `)+(i!=null?tmName(O[i]):'')),lead&&s.g>0?el('div',{class:'opn'},tmFoe(S.oi)&&S.oi!==i?btn(_t(`Auf ${oname(O[S.oi])} ansetzen`,`Send to ${oname(O[S.oi])}`),()=>{TM.tg[s.g]=S.oi;TM.pat=0;tmTick()}):null,TM.tg[s.g]!=null?btn(_t('Ziel automatisch','Automatic target'),()=>{delete TM.tg[s.g];TM.pat=0;tmTick()}):null):null,el('ul',{class:'tml'},G.map(o=>TM.mem.find(m=>m.id===o.id)).filter(Boolean).map(row)))}
      const rest=TM.mem.filter(m=>!p.o.some(o=>o.id===m.id));if(rest.length)K.push(el('h4',{},_t('Ohne Auftrag','No task yet')),el('ul',{class:'tml'},rest.map(row)))}
    else K.push(el('h4',{},_t('Im Team','In the team')),el('ul',{class:'tml'},TM.mem.map(row)));
    if(lead&&TM.mem.length>1)K.push(el('p',{class:'mu'},_t('Du bist Commander: Das Ziel, das du auf der Karte oder in der Liste wählst, gilt für deine Gruppe.','You are the commander: the target you pick on the map or in the list applies to your group.')));
    K.push(el('label',{class:'ck'},el('input',{type:'checkbox',checked:!!TM.follow,on:{change:e=>{TM.follow=e.target.checked?1:0;TM.done='';tmSave();tmApply()}}}),_t('Mein Ziel und meine Waffe nach dem Auftrag stellen','Set my target and weapon from the task')));
    K.push(el('h4',{},_t('Einladen','Invite')),el('div',{class:'opn'},el('b',{class:'tmcode'},R.code),btn(TM.cp?_t('Link kopiert','Link copied'):_t('Link kopieren','Copy link'),async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname+'?team='+R.code);TM.cp=1}catch(e){TM.err=_t('Kopieren ging nicht. Gib den Code weiter.','Copying failed. Pass on the code.')}tmSig='';tmBox();setTimeout(()=>{TM.cp=0;tmSig='';tmBox()},2500)}),btn(_t('Team verlassen','Leave team'),()=>{TM.on=0;TM.open=0;TM.inv='';tmSave();tmSync('leave')})));
  }else{
    K.push(el('p',{},_t('Mit anderen auf dieser Seite bekommt jeder einen eigenen Auftrag mit Uhrzeit: Einer lockt oder sättigt die Flugabwehr, der andere greift im richtigen Moment an.','With others on this site, everyone gets their own timed task: one baits or saturates the air defence, the other strikes at the right moment.')));
    K.push(el('label',{class:'ck nm'},_t('Dein Name im Team ','Your name in the team '),el('input',{type:'text',maxlength:24,value:TM.name||live.me,autocomplete:'off',on:{change:e=>{TM.name=e.target.value.trim().slice(0,24);if(TM.id)tmSave()}}})));
    let ci;const join=()=>{const c=ci.value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length!==6){TM.err=_t('Der Code hat 6 Zeichen.','The code has 6 characters.');ci.blur();return tmBox()}ci.blur();TM.inv='';tmSync('join',c)};
    K.push(el('div',{class:'opn'},el('span',{},el('b',{},_t('Mit Code beitreten','Join with a code'))),ci=el('input',{type:'text',class:'tmci',maxlength:8,value:TM.inv,placeholder:'ABC234',autocomplete:'off','aria-label':_t('Teamcode','Team code'),on:{keydown:e=>{if(e.key==='Enter')join()}}}),btn(_t('Beitreten','Join'),join,TM.inv?'pri':'')),el('div',{class:'opn'},el('span',{},el('b',{},_t('Oder selbst eins aufmachen','Or start your own'))),btn(_t('Team erstellen','Create team'),()=>tmSync('new'),TM.inv?'':'pri')))}
  K.push(el('h4',{},_t('Mitspieler automatisch finden','Find teammates automatically')),el('label',{class:'ck'},el('input',{type:'checkbox',checked:!!TM.open,on:{change:e=>{TM.open=e.target.checked?1:0;if(TM.open)TM.next=0;tmSave();if(TM.open||TM.id)tmSync()}}}),_t('Mit Leuten aus meinem Gefecht verbinden, die das auch eingeschaltet haben','Connect me with people in my match who have this switched on too')));
  if(TM.open&&!R)K.push(el('p',{class:'mu'},live.on&&ok()&&live.map?_t('Suche läuft. Es klappt, sobald im Kampfprotokoll ein paar Namen stehen.','Searching. It works once a few names are in the combat log.'):_t('Dafür muss die Live-Verbindung laufen und ein Gefecht offen sein.','This needs the live connection and an open match.')));
  if(TM.near.length)K.push(el('h4',{},_t('Im selben Gefecht','In the same match')),el('ul',{class:'tml'},TM.near.map(n=>el('li',{},el('div',{class:'tmm'},el('b',{},n.name),el('span',{class:'mu'},tmPlane(n.plane))),el('div',{class:'tma'},btn(_t('Zusammen fliegen','Fly together'),()=>tmSync('with',n.id)))))));
  K.push(el('p',{class:'mu',style:'margin-top:14px'},_t('Im Team sehen die anderen deinen Namen, dein Flugzeug und deine Position. Bei der automatischen Suche gehen dazu Prüfwerte (Hashes) der Spielernamen aus dem Protokoll an den Server. Nach 15 Minuten ohne Verbindung verfällt alles, spätestens am nächsten Tag ist es gelöscht. ','In a team the others see your name, aircraft and position. The automatic search also sends hashes of the player names in the log to the server. Everything expires after 15 minutes without a connection and is deleted by the next day at the latest. '),el('a',{href:'datenschutz.html'},_t('Datenschutz','Privacy'))));
  b.replaceChildren(...K.filter(Boolean))}
