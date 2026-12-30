'use strict';
/* Radarkontakte: von welcher Stellung, aus welcher Entfernung, in welcher Hoehe und in welchem Flugzeug dich ein Radar gepingt oder gelockt hat.
   Das Spiel gibt sein Radarwarngeraet nicht nach aussen. Darum kommen die Meldungen vom Spieler (zwei Tasten, Fragen nach dem Flug)
   und von selbst aus Abschuessen durch Radar-SAMs. Alles bleibt in diesem Browser.
   Eintrag: {p Flugzeug, g Gruppe, s Name der Stellung, u Einheit, k lock|ping|none, d Entfernung, h Hoehe ueber Grund, x,z,sx,sz, m Karte|Seite, at, n} */
let RCL=[];try{const a=JSON.parse(localStorage.getItem('nefp-locks')||'[]');if(Array.isArray(a))RCL=a.filter(q=>q&&P_num(q.d)&&P_num(q.x)&&P_num(q.z))}catch(e){}
function P_num(v){return typeof v==='number'&&isFinite(v)}
const rcSave=()=>{if(RCL.length>300)RCL.splice(0,RCL.length-300);try{localStorage.setItem('nefp-locks',JSON.stringify(RCL))}catch(e){}};
/* alle Baureihen eines Stealth-Flugzeugs lernen gemeinsam, ebenso alle ohne Stealth */
const rcGroup=u=>P[u]?.st?u.replace(/^((?:f|j)_\d+).*/,'$1'):'norm';
/* Radar-SAM einer Stellung mit der groessten Reichweite */
function rcGun(o){let b=null;if(!o.e)return null;for(const [u] of compo(o)||[])for(const w of D.aa[u]?.w||[])if((w.k==='sarh'||w.k==='arh')&&(!b||b.r<w.r))b={u,r:w.r,rb:D.aa[u].rb||70.7};return b}
/* Reichweite, ab der ein Radar dieses Flugzeug aufschalten kann (m). Vierte Wurzel der Radarsignatur; a 1: von der Seite, 2: von hinten.
   5 m2 Grundflaeche sind geschaetzt, die Faktoren je Richtung und die Radardaten stehen in den Spieldateien. 35 % Zuschlag, weil Spieler von frueheren Locks berichten */
const rcMul=st=>[1,2].map(a=>(5*st[a])**.25*1.35);
const rcFitC={};
/* gelernter Faktor: Meldungen "gelockt" zeigen, dass es mindestens so weit reicht, "nichts" zeigt, dass es nicht so weit reicht */
function rcFit(u){const st=P[u]?.st;if(!st)return 1;const g=rcGroup(u),L=RCL.filter(q=>q.g===g&&q.u),sig=g+L.length+'|'+(L[L.length-1]?.at||0);if(rcFitC[g]?.sig===sig)return rcFitC[g].v;const m=rcMul(st)[0];let b=1,bv=1e9;
  for(let q=.5;q<=2.2;q+=.02){let e=3*Math.log(q)**2;for(const c of L){const w=D.aa[c.u];if(!w)continue;const r=c.d/((w.rb||70.7)*1e3*m);if(r<.05)continue;const x=Math.log(r/q);e+=(c.k==='lock'?Math.max(0,x)**2*4:c.k==='none'?Math.max(0,-x)**2*2:Math.max(0,x)**2*.5)*(c.n||1)}if(e<bv){bv=e;b=q}}
  rcFitC[g]={sig,v:+b.toFixed(2)};return rcFitC[g].v}
const rcLo=u=>{const st=P[u]?.st;if(!st)return 0;const f=rcFit(u);return rcMul(st).map(v=>+(v*f).toFixed(3))};
/* Stellen, an denen du gelockt wurdest, zaehlen fuer Routen und Zonen: nur ab der Hoehe von damals und nur fuer die gleiche Art Flugzeug */
const rcLevel=h=>h==null||h<350?0:h<6500?1:2;
const rcW=q=>q.k==='none'?0:objs().some((o,i)=>S.dead.includes(i)&&Math.hypot(o.x-q.sx,o.z-q.sz)<1500)?0:+((q.k==='lock'?.4:.12)*Math.min(2,1+.4*((q.n||1)-1))*(Date.now()-q.at>42*864e5?.5:1)).toFixed(2);
const rcHere=()=>{const g=rcGroup(S.p),k=learnKey();return RCL.filter(q=>q.m===k&&q.g===g)};
const rcPts=()=>rcHere().map(q=>[q.x,q.z,rcW(q),rcLevel(q.h)]).filter(q=>q[2]>0);
function rcAdd(q){const o=RCL.find(a=>a.m===q.m&&a.g===q.g&&a.k===q.k&&a.s===q.s&&rcLevel(a.h)===rcLevel(q.h)&&Math.hypot(a.x-q.x,a.z-q.z)<2500);
  if(o){o.n=(o.n||1)+1;o.at=q.at;if(q.k==='none'?q.d<o.d:q.d>o.d)Object.assign(o,{d:q.d,x:q.x,z:q.z,h:q.h})}else RCL.push(q);rcSave();return o||q}
const rcMake=(oi,k,x,z,h)=>{const o=oi==null?null:objs()[oi],g=o&&rcGun(o);return{p:S.p,g:rcGroup(S.p),k,s:o?oname(o):null,u:g?.u||null,d:o?Math.round(Math.hypot(o.x-x,o.z-z)):0,h:h==null?null:Math.round(h),x:Math.round(x),z:Math.round(z),sx:o?Math.round(o.x):null,sz:o?Math.round(o.z):null,m:learnKey(),at:Date.now(),n:1}};
/* Wer kommt gerade in Frage? Radar-Stellungen, die dich erreichen, die naechste gemessen an ihrer Reichweite zuerst */
function rcCand(){const p=live.pos;if(!p||live.map!==S.map)return[];const t=cfg().team,b=live.look?.b?.[0];return objs().map((o,i)=>{if(o.t===t||S.dead.includes(i))return null;const g=rcGun(o);if(!g)return null;const d=Math.hypot(o.x-p[0],o.z-p[1]);return d<g.r*1.25?{i,d,v:d/g.r-(i===b?.5:0)}:null}).filter(Boolean).sort((a,c)=>a.v-c.v).slice(0,4)}
const RC={e:null,L:[],t:0};
/* Taste gedrueckt: sofort mit der wahrscheinlichsten Stellung merken, danach laesst sie sich berichtigen */
function rcHit(k){const p=live.pos;if(!p||live.map!==S.map||!S.p)return false;const L=rcCand();RC.L=L;RC.t=Date.now();RC.k=k;RC.at=[p[0],p[1],live.agl];RC.i=L[0]?.i??null;RC.e=RC.i==null?null:rcAdd(rcMake(RC.i,k,...RC.at));RC.say=RC.e?'':_t('Keine Radar-Stellung in Reichweite. Vermutlich war es ein Jäger.','No radar site in range. It was probably a fighter.');rcDone();return true}
function rcUndo(e){const i=RCL.indexOf(e);if(i>=0){if((e.n||1)>1)e.n--;else RCL.splice(i,1)}rcSave()}
function rcPick(i){if(RC.e)rcUndo(RC.e);RC.i=i;RC.e=i==null?null:rcAdd(rcMake(i,RC.k,...RC.at));rcDone()}
let rcT=0;function rcDone(){liveSig='';liveBox();clearTimeout(rcT);rcT=setTimeout(()=>refresh(1),1500)}
const rcH=h=>h==null?'':_t(`, ${nf(h)} m hoch`,`, at ${nf(h)} m`);
function rcBox(){if(!live.map||live.map!==S.map||!live.pos)return null;const O=objs(),on=Date.now()-RC.t<45e3;
  return el('div',{class:'warnm rcb'},el('b',{},_t('Radarwarner meldet?','Radar warning?')),el('div',{class:'seg'},el('button',{type:'button',on:{click:()=>rcHit('ping')}},_t('Gepingt','Pinged')),el('button',{type:'button',on:{click:()=>rcHit('lock')}},_t('Gelockt','Locked'))),
    on?el('p',{role:'status'},RC.e?_t(`Gemerkt: ${RC.k==='lock'?'gelockt':'gepingt'} von ${RC.e.s}, ${km(RC.e.d)}${rcH(RC.at[2])}.`,`Noted: ${RC.k==='lock'?'locked':'pinged'} by ${RC.e.s}, ${km(RC.e.d)}${rcH(RC.at[2])}.`):RC.say||_t('Nicht gezählt.','Not counted.')):el('p',{class:'mu'},_t('Tippen, sobald es piept. Die Seite merkt sich Stellung, Entfernung, Höhe und Flugzeug. Nach dem Flug fragt sie auch selbst.','Tap when it beeps. The site notes the radar, distance, altitude and aircraft. It also asks after the flight.')),
    on&&RC.L.length?el('div',{class:'seg'},RC.L.map(q=>el('button',{type:'button','aria-pressed':String(RC.i===q.i),on:{click:()=>rcPick(q.i)}},`${oname(O[q.i])}, ${km(q.d)}`)),el('button',{type:'button','aria-pressed':String(RC.i==null),on:{click:()=>rcPick(null)}},_t('Jäger','Fighter'))):null)}
/* Abschuss durch eine Radar-SAM: sie hatte dich sicher im Lock */
function rcFell(oi,f){const o=objs()[oi];if(o&&S.p&&rcGun(o))rcAdd(rcMake(oi,'lock',f.x,f.z,f.h))}
/* Mitschrift im Flug: je Radar-Stellung die kleinste Entfernung mit freier Sicht. Daraus werden die Fragen in der Auswertung */
function rcTick(T){const b=live.look?.b,p=live.pos;if(!b||!p||b[2]!=='sarh'&&b[2]!=='arh')return;const R=T.rd||={},q=R[b[0]];if(!q||b[1]<q.d)R[b[0]]={d:b[1],x:p[0],z:p[1],h:live.agl,s:(q?.s||0)+.5};else q.s+=.5}
function rcAsk(d){if(!d.rd?.length)return null;const O=objs(),W_={lock:_t('Gelockt','Locked'),ping:_t('Nur gepingt','Only pinged'),none:_t('Nichts','Nothing')};
  return el('div',{class:'rca'},el('b',{},_t('Hat dich davon etwas erfasst?','Did any of these detect you?')),d.rd.map(q=>O[q.oi]?el('div',{},el('span',{},`${oname(O[q.oi])}, ${km(q.d)}${rcH(q.h==null?null:Math.round(q.h))}`),el('div',{class:'seg'},Object.keys(W_).map(k=>el('button',{type:'button','aria-pressed':String(q.a===k),on:{click:()=>{if(q.e)rcUndo(q.e);q.a=k;q.e=rcAdd(rcMake(q.oi,k,q.x,q.z,q.h));liveSig='';liveBox();clearTimeout(rcT);rcT=setTimeout(()=>refresh(1),1500)}}},W_[k])))):null))}
/* Liste unter Ziele: was bisher gelernt wurde */
function rcList(){const st=P[S.p]?.st,g=rcGroup(S.p),k=learnKey(),A=RCL.filter(q=>q.g===g&&q.k!=='none'),by={};if(!st&&!A.length)return null;
  for(const q of A){const n=q.s?.replace(/ (\d+|[A-H])$/,'')||'?',b=by[n]||={n,d:0,h:null,l:0,p:0};if(q.k==='lock'){b.l+=q.n||1;if(q.d>b.d)b.d=q.d;if(q.h!=null&&(b.h==null||q.h<b.h))b.h=q.h}else b.p+=q.n||1}
  const B=Object.values(by).sort((a,b)=>b.d-a.d),mine=RCL.filter(q=>q.m===k&&q.g===g).sort((a,b)=>b.at-a.at),nm=st?P[S.p].n:_t('Flugzeuge ohne Stealth','aircraft without stealth'),lo=st&&rcLo(S.p),E={};
  if(st)for(const o of objs()){const w=o.t!==cfg().team&&rcGun(o);if(!w)continue;const n=oname(o).replace(/ (\d+|[A-H])$/,'');E[n]=Math.max(E[n]||0,Math.min(w.r,w.rb*1e3*lo[0]))}
  return el('div',{class:'sec','data-t':'ziele'},el('h3',{},_t('Radar gegen dich','Radar against you')),
    st?el('p',{},_t(`Stealth macht ${nm} nicht unsichtbar, es verkürzt nur die Entfernung, ab der dich ein Radar aufschaltet. Näher dran schützt es gar nicht.`,`Stealth does not make the ${nm} invisible, it only shortens the distance at which a radar can lock you. Closer than that it gives no protection.`)):null,
    st&&Object.keys(E).length?el('ul',{class:'tl kl'},Object.entries(E).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([n,d])=>el('li',{},el('span',{},n),el('b',{},_t(`Lock ab etwa ${km(d)}`,`lock from about ${km(d)}`))))):null,
    st?el('p',{class:'mu'},rcFit(S.p)===1?_t('Geschätzt aus den Spieldaten. Mit jeder Meldung im Flug wird es genauer.','Estimated from game data. Every report in flight makes it more accurate.'):_t(`Aus deinen Meldungen angepasst: ${rcFit(S.p)>1?'+':'−'}${Math.round(Math.abs(rcFit(S.p)-1)*100)} % gegenüber den Spieldaten.`,`Adjusted by your reports: ${rcFit(S.p)>1?'+':'−'}${Math.round(Math.abs(rcFit(S.p)-1)*100)}% compared with the game data.`)):null,
    B.length?el('h4',{},_t(`Bisher gemeldet, ${nm}`,`Reported so far, ${nm}`)):null,B.length?el('ul',{class:'tl kl'},B.slice(0,8).map(b=>el('li',{},el('span',{},b.n),el('span',{},b.l?_t(`gelockt bis ${km(b.d)}${b.h!=null?`, ab ${nf(b.h)} m Höhe`:''} (${b.l}×)`,`locked up to ${km(b.d)}${b.h!=null?`, from ${nf(b.h)} m altitude`:''} (${b.l}×)`):_t(`gepingt (${b.p}×)`,`pinged (${b.p}×)`))))):null,
    mine.length?el('details',{},el('summary',{},_t(`Meldungen auf dieser Karte (${mine.length})`,`Reports on this map (${mine.length})`)),el('ul',{class:'tl kl'},mine.slice(0,20).map(q=>el('li',{},el('span',{},`${{lock:_t('Gelockt','Locked'),ping:_t('Gepingt','Pinged'),none:_t('Nicht erfasst','Not detected')}[q.k]}: ${q.s||'?'}, ${km(q.d)}${rcH(q.h)}, ${P[q.p]?.n||q.p}`),el('button',{type:'button',class:'x','aria-label':_t('Vergessen','Forget'),on:{click:()=>{RCL.splice(RCL.indexOf(q),1);rcSave();refresh(1)}}},'×'))))):null)}
function rcPaint(){for(const q of rcHere()){if(q.k==='none')continue;const x=X(q.x),y=Z(q.z),c=q.k==='lock'?'#ff6b5e':'#ffd23f';cx.lineWidth=2;cx.setLineDash([3,3]);cx.strokeStyle=c+'aa';cx.beginPath();cx.moveTo(X(q.sx),Z(q.sz));cx.lineTo(x,y);cx.stroke();cx.setLineDash([]);cx.beginPath();cx.arc(x,y,5,0,7);cx.fillStyle=c;cx.fill();cx.strokeStyle='#0c1216';cx.stroke()}}
