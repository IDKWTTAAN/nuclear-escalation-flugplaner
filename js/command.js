'use strict';
/* Commander-Modus, allein oder im Team. Sagt vor jedem Start: von welchem Feld, mit welchem Flugzeug, welcher Beladung und auf welches Ziel.
   Allein sucht er das beste Ziel ueber alle Flugzeuge der Garage. Im Team kommen Ziel und Rolle vom Commander, hier wird nur noch das passende Flugzeug samt Startfeld gesucht.
   Gerechnet wird nur am Boden, damit im Flug nichts bremst. CM.o: {u,oi,f,start,risk,pts,km,r Rolle} */
const CM={on:(()=>{try{return localStorage.getItem('nefp-cmd')==='1'?1:0}catch(e){return 0}})(),o:null,sig:'',b:0,at:0,skip:[],man:0,key:'',new:0};
const cmAir=()=>live.on&&!!live.pos,cmTask=()=>TM.mine&&TM.mem.length>1&&tmSame()&&TM.mine.r!=='cover'&&TM.mine.r!=='bait'&&tmFind(TM.mine)!=null?TM.mine:null;
function cmSet(v){CM.on=v?1:0;try{localStorage.setItem('nefp-cmd',CM.on)}catch(e){}CM.sig='';CM.skip=[];CM.man=0;if(!v)CM.o=null;cmDraw();cmTick()}
const cmFits=()=>[...new Set([S.p,...GA.filter(u=>P[u]?.lo_&&!P[u].nk&&erasFor(P[u].br).includes(S.era))])].filter(u=>P[u]?.lo_).slice(0,10);
function cmTick(){if(!CM.on||CM.b||!D||!S.p||busy||!loaded[S.map]||cmAir()||live.ask||NW.on||P[S.p].nk)return;const now=Date.now();if(now-CM.at<4e3)return;const q=cmTask();
  const sig=JSON.stringify([S.map,S.side,S.foe,S.era,S.phase,S.eg,S.ter,S.p,[...S.dead].sort(),live.on?live.lk.filter(q=>lkEnd(q)>now).map(q=>q.u+q.i):0,cmFits(),q&&[tmFind(q),q.r,q.f],CM.skip,Math.round(S.spots.length/5),learnPts().length]);
  if(sig===CM.sig)return;CM.sig=sig;CM.at=now;cmPlan(q,sig)}
async function cmPlan(q,sig){CM.b=1;cmDraw();const ok_=()=>CM.on&&!cmAir()&&S.map===m&&CM.sig===sig,m=S.map,C=[];
  try{/* eigener Rechenkern, damit Warnungen und Route nicht warten muessen */flId();const w=await tmEngine(m),ask=(op,a)=>w.go(op,a);await flTo(w);if(!ok_())return;const L=cmFits(),base=u=>asPlane(u,()=>({st:{...st(),spawn:null,from:null,not:lkNow(u)},roles:roleSet(),P:params()}));
    if(q){const oi=tmFind(q),e=await ask('team',{st:{...st(),spawn:null,from:null},oi,list:L.map(u=>{const b=base(u);return{id:u,P:b.P,roles:b.roles,from:null,not:lkNow(u)}})});if(!ok_())return;
      for(const p of e.m){const fit=o=>q.r==='sead'?o.k==='arm':q.r==='sat'?TEAM.FAR(o)&&o.k!=='arm':o.k!=='arm';const own_=p.id===S.p&&q.f?p.o.filter(o=>o.f===q.f):[],b=(own_.length?own_:p.o.filter(fit)).map(o=>({u:p.id,oi,f:o.f,start:o.start,risk:o.risk,km:Math.round(o.way/1e3),pts:0,r:q.r,w:o.fit*Math.min(3,o.n*(q.r==='sat'?.25:1))**.3*Math.exp(-o.risk*.7)})).sort((a,b)=>b.w-a.w)[0];if(b)C.push(b)}}
    else for(const u of L){const b=base(u),r=await ask('rank',{st:b.st,roles:b.roles});if(!ok_())return;const O=objs(),t=r.filter(x=>O[x.oi]&&!CM.skip.includes(x.oi)&&!/^(cover|spaa)$/.test(O[x.oi].k)).map(x=>({u,oi:x.oi,f:x.f,risk:x.risk,pts:x.pts,km:x.km,w:worth(x,O)*[1,.9,.5,.2][LV(x.risk)]})).sort((a,b)=>b.w-a.w);if(t[0]){t[0].alt=t[1];C.push(t[0])}}
    /* beim jetzigen Flugzeug bleiben, wenn ein anderes nicht deutlich besser ist */
    const best=C.reduce((a,b)=>!a||b.w>a.w?b:a,null),me=C.find(a=>a.u===S.p),o=best&&me&&best.w<me.w*1.15?me:best;
    if(o&&o.start==null){const b=base(o.u),pl=await ask('plan',{st:b.st,oi:o.oi,roles:b.roles,force:o.f});if(!ok_())return;const r=[...pl.routes].sort((a,b)=>a.risk-b.risk)[0];if(r)Object.assign(o,{start:r.start,risk:r.risk,km:Math.round(r.dIn/1e3)})}
    CM.o=o;const k=o?[o.u,o.oi,o.f,o.start].join():'';if(k!==CM.key){CM.key=k;CM.new=Date.now();}if(o&&live.on&&live.map&&CM.dead){CM.dead=0;nwSay(['orders'],2,'team_new')}
    if(o&&o.u===S.p&&!CM.man&&!q&&(S.oi!==o.oi||S.fam!==o.f)){S.oi=o.oi;S.force=o.f;S.role=null;S.spawn=null;closeTip();refresh(S.tab==='team'||S.live)}
  }catch(e){console.error('Commander:',e)}finally{CM.b=0;if(!(TM.mem.length>1)){clearTimeout(twT);twT=setTimeout(twEnd,2e4)}CM.at=Date.now();if(CM.sig!==sig)CM.at=0;cmDraw()}}
/* Vorschlag annehmen: Flugzeug, Ziel, Waffe und Startfeld uebernehmen */
function cmTake(){const o=CM.o;if(!o)return;const u=o.u!==S.p;S.p=o.u;S.fam=null;if(u&&!live.on)S.era=erasFor(P[o.u].br).includes(S.era)?S.era:eraOf(P[o.u].br);S.spawn=o.start>=0?o.start:null;S.mode=0;target(o.oi);S.force=o.f;CM.man=0;refresh()}
function cmLoad(o){const O=objs()[o.oi];return asPlane(o.u,()=>{S.fam=o.f==='gun'?null:o.f;return o.f==='gun'?lo('air'):loadFor(roleOf(O.k),O)})}
/* nach dem Tod sofort neu planen und zeigen */
function cmDead(){if(!CM.on)return;CM.dead=1;CM.sig='';CM.skip=[];CM.man=0;CM.at=Date.now()-2500;S.tab='team';if(S.p)drawRight()}
function cmLocks(u){const L=lkNow(u);if(!L.length)return null;const O=objs();return el('p',{class:'mu'},L.map(i=>_t(`${oname(O[i])} ist für ${P[u].n} noch etwa ${lkMin(i,u)} min gesperrt.`,`${oname(O[i])} is locked for ${P[u].n} for about ${lkMin(i,u)} more min.`)).join(' '))}
function cmBox(){const K=[el('h3',{},_t('Commander','Commander')),el('label',{class:'ck'},el('input',{type:'checkbox',checked:!!CM.on,on:{change:e=>cmSet(e.target.checked)}}),_t('Sag mir vor jedem Start, wo ich spawnen, was ich mitnehmen und was ich angreifen soll','Tell me before every spawn where to spawn, what to take and what to attack'))];
  if(!CM.on){K.push(el('p',{class:'mu'},_t('Geht allein und im Team. Allein sucht er das beste Ziel für alle Flugzeuge in deiner Garage.','Works alone and in a team. Alone it finds the best target across all aircraft in your garage.')));return K}
  const o=CM.o,O=objs(),q=TM.mine,team=TM.mem.length>1&&q&&tmSame();
  if(cmAir()){const t=S.oi!=null&&O[S.oi];K.push(el('p',{},t?_t(`Du bist unterwegs zu ${oname(t)}. Der nächste Vorschlag kommt nach der Landung oder dem Abschuss.`,`You are on your way to ${oname(t)}. The next suggestion comes after landing or being shot down.`):_t('Du bist in der Luft. Der nächste Vorschlag kommt nach der Landung oder dem Abschuss.','You are airborne. The next suggestion comes after landing or being shot down.')));return K}
  if(team&&(q.r==='cover'||q.r==='bait')){const f=q.sp!=null&&O[q.sp];K.push(el('dl',{class:'ord'},f?[el('dt',{},_t('Start','Spawn')),el('dd',{},el('b',{},oname(f)))]:null,el('dt',{},_t('Mitnehmen','Take')),el('dd',{},(lo('air')?.w||[]).map(([w,n])=>`${n}× ${W[w].n}`).join(', ')||_t('Bordkanone','Gun')),el('dt',{},_t('Aufgabe','Task')),el('dd',{},el('b',{},ROLN[q.r]))),cmLocks(S.p));return K}
  if(!o){K.push(el('p',{class:'mu'},CM.b||!CM.sig||busy?_t('Vergleiche deine Flugzeuge, Startfelder und Ziele …','Comparing your aircraft, spawn fields and targets …'):_t('Gerade ist kein Ziel sinnvoll. Flieg Luftkampf über der eigenen Linie.','No target makes sense right now. Fly air combat above your own line.')));return K}
  if(!O[o.oi]||O[o.oi].t===cfg().team)return K;
  const l=cmLoad(o),sp=o.start>=0?O[o.start]:null,mid=sideMid(),L=lkNow(o.u),dd=(...k)=>el('dd',{},...k);
  K.push(el('dl',{class:'ord'+(CM.b?' calc':'')},
    el('dt',{},_t('Start','Spawn')),dd(el('b',{},sp?oname(sp):_t('Beliebiges Feld','Any field')),sp?el('span',{class:'mu'},_t(`im ${comp(sp.x-mid[0],sp.z-mid[1],1)}, ${o.km} km bis zum Ziel`,`in the ${comp(sp.x-mid[0],sp.z-mid[1],1)}, ${o.km} km to the target`)):null),
    el('dt',{},_t('Flugzeug','Aircraft')),dd(el('b',{},P[o.u].n),o.u!==S.p?el('span',{class:'mu'},_t(`passt hier besser als ${P[S.p].n}`,`fits better here than ${P[S.p].n}`)):null),
    el('dt',{},_t('Mitnehmen','Take')),dd(el('b',{},l?l.w.map(([w,n])=>`${n}× ${W[w].n}`).join(', '):_t('Bordkanone','Gun'))),
    el('dt',{},_t('Angreifen','Attack')),dd(el('b',{},oname(O[o.oi])),/* im Team zaehlt die gemeinsame Chance, nicht das Risiko eines Alleingangs */team?null:lvEl(o.risk),team?q.r==='strike'?null:el('span',{class:'mu'},ROLN[q.r]):el('span',{class:'mu'},_t(`${nf(o.pts)} Punkte`,`${nf(o.pts)} points`)))));
  const n=cmLocks(o.u);if(n)K.push(n);
  K.push(el('div',{class:'row'},el('button',{type:'button',class:'btn pri',on:{click:cmTake}},_t('Route dazu zeigen','Show the route')),team?null:el('button',{type:'button',class:'btn',on:{click:()=>{CM.skip=[...CM.skip.slice(-6),o.oi];CM.sig='';CM.at=0;cmTick()}}},_t('Anderes Ziel','Another target'))));
  if(GA.length<2)K.push(el('p',{class:'mu',style:'margin-top:10px'},_t('Trag alle Flugzeuge, die du im Gefecht dabei hast, in die ','Add all aircraft you bring to the match to the '),el('button',{class:'link',type:'button',on:{click:()=>show('garage')}},'Garage'),_t(' ein, dann wechselt er auch zwischen ihnen.',', then it switches between them too.')));
  if(live.on&&live.esc?.lv>=1&&l&&!l.w.some(([w])=>W[w].k.startsWith('aam')))K.push(el('p',{class:'am'},_t('Ab jetzt sind Atombomben möglich. Mit dieser Beladung hast du gegen Flugzeuge nur die Kanone.','Nukes are possible from now on. With this loadout you only have the gun against aircraft.')));
  return K}
let cmSig='';
function cmDraw(){const b=$('#cmd');if(!b||held&&Date.now()-held<5e3)return;const K=cmBox().filter(Boolean),s=K.map(k=>k.textContent).join('|')+CM.on+CM.b;if(b.children.length&&s===cmSig)return;cmSig=s;b.replaceChildren(...K)}
setInterval(()=>{if(!D||!S.p)return;try{cmTick();cmDraw()}catch(e){console.error(e)}},1e3);
