'use strict';
/* Flugfeldsperre. Nach einem Tod ist dasselbe Flugzeug auf dem Feld, von dem es gestartet ist, 480 s gesperrt (afterRespawnDelaySec in den Missionsdateien).
   Andere Felder und andere Flugzeuge gehen sofort. Ob das Spiel ab dem Start oder ab dem Tod zaehlt, steht nirgends eindeutig: angenommen wird der Tod,
   bis die Seite sieht, dass es frueher ging. live.lk: {u Flugzeug, i Feld, sp Start, die Tod oder null nach einer Landung} */
const LOCK=480e3,LKS={on:null,n:0,b:(()=>{try{return localStorage.getItem('nefp-lockb')==='s'?1:0}catch(e){return 0}})()};live.lk=[];
const lkEnd=q=>(q.die&&!LKS.b?q.die:q.sp)+LOCK,lkList=(u=S.p)=>live.on&&live.map===S.map?live.lk.filter(q=>q.u===u&&lkEnd(q)>Date.now()):[];
const lkNow=u=>lkList(u).map(q=>q.i),lkMin=(i,u=S.p)=>{const q=lkList(u).find(q=>q.i===i);return q?Math.max(1,Math.ceil((lkEnd(q)-Date.now())/6e4)):0};
const lkText=(i,u=S.p)=>{const m=lkMin(i,u);return m?_t(`Für ${P[u].n} noch etwa ${m} min gesperrt.`,`Locked for ${P[u].n} for about ${m} more min.`):''};
const lkClear=()=>{live.lk=[];LKS.on=null};
/* eigene Startfelder: Flugfelder, Hauptbasis und fuer Traegerflugzeuge der Traeger */
const ownFields=(cv=0)=>objs().map((o,i)=>({o,i})).filter(({o,i})=>o.t===cfg().team&&!S.dead.includes(i)&&(AF(o)||cv&&o.c==='aircraftcarrier'));
/* aus alive(): das Flugzeug rollt an */
function lkStart(me){if(!live.map||live.map!==S.map||!S.p||live.ask)return;const u=live.type||S.p,n=ownFields(1).map(q=>({...q,d:Math.hypot(q.o.x-me.x,q.o.z-me.z)})).sort((a,b)=>a.d-b.d)[0];
  if(!n||n.d>5000){if(LKS.on?.u!==u)LKS.on=null;return}
  const old=live.lk.find(q=>q.u===u&&q.i===n.i&&q.die);if(old&&Date.now()<old.die+LOCK&&Date.now()>old.sp+LOCK&&!LKS.b){LKS.b=1;try{localStorage.setItem('nefp-lockb','s')}catch(e){}}
  live.lk=live.lk.filter(q=>q.u!==u||q.i!==n.i);LKS.on={u,i:n.i,sp:Date.now()};lsave()}
/* aus died(): abgestuerzt, abgeschossen oder gelandet und ausgestiegen */
function lkDead(L){const q=LKS.on;LKS.on=null;if(!q)return;const land=(live.tas0||0)<350&&ownFields(1).some(({o})=>Math.hypot(o.x-L.x,o.z-L.z)<4000);live.lk=live.lk.filter(a=>a.u!==q.u||a.i!==q.i);live.lk.push({...q,die:land?null:Date.now()});if(S.spawn===q.i&&S.p===q.u)S.spawn=null;lsave();clearTimeout(live.rf);live.rf=setTimeout(()=>refresh(1),300)}
function lkTick(){const n=lkNow().length;if(n!==LKS.n){const less=n<LKS.n;LKS.n=n;if(less&&S.p)refresh(1)}}
