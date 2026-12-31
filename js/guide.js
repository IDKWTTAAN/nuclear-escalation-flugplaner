'use strict';
/* Ansagen fuer Kurs und Hoehe entlang der geplanten Route und fuer den Auftrag im Team. Beide getrennt von den Warnungen einstellbar:
   live.nav 0 aus, 1 wenn sich etwas aendert, 2 dazu alle 20 Sekunden. live.tv voice, tones, off.
   Kurs und Hoehe kommen immer zusammen. Warnungen haben Vorrang, dann schweigt die Fuehrung */
const GD={ph:0,oi:null,t:0,hd:null,al:null,out:0,said:''};
const voiceUse=()=>/voice|codes/.test(live.mode)||live.nav>0||live.tv==='voice';
const style=()=>live.mode==='codes'?'codes':'voice';
/* Bausteine der Hoehe. w: {g: m ueber Grund} oder {a: m Hoehenmesser} */
function altIds(w){const c=style()==='codes',cur=w.g?live.agl:live.H,want=w.g||w.a,tol=w.g?Math.max(35,want*.6):500,k=cur==null?'alt':cur>want+tol?'desc':cur<want-tol&&w.a?'climb':'alt';
  if(w.g)return c?['c_deck','c_n'+w.g]:['n_'+k,'n_g'+w.g];return[(c?'k_':'n_')+k,'n_a'+w.a]}
const hdId=h=>'s_h'+((Math.round(h/10)*10%360)||360);
function navIds(turn,h,w,pre){const c=style()==='codes';return[pre,turn?(c?'c_':'v_')+(turn>0?'right':'left'):c?'k_hold':'n_hdg',hdId(h),...altIds(w)].filter(i=>i&&VO[i])}
/* sichere Tiefflughoehe: unter dem, was die Radare auf den naechsten Sekunden sehen, hoechstens 100 m */
function lowAlt(){const t=Math.min(live.here?.top??5e3,live.topN??5e3);return[100,75,50,40,30,20,15].find(l=>l<=t*.9)||15}
const bear=(x,z)=>(Math.atan2(x-live.pos[0],z-live.pos[1])/rad+360)%360,turnTo=h=>((h-live.mv.hd/rad)%360+540)%360-180;
/* Ziel der Fuehrung: Koederpunkt im Team, sonst ein Punkt voraus auf der eigenen Route */
function navGoal(){const q=TM.mine,s=tmLeft(q),[mx,mz]=live.pos;if(q&&q.r==='bait'&&q.bx!=null&&tmSame()&&(s==null||s>0)){return{hd:bear(q.bx,q.bz),w:{a:altStep(q.bh)},near:Math.hypot(q.bx-mx,q.bz-mz)<2500}}
  const r=routes[S.mode];if(!r||r.oi!==S.oi)return null;const O=objs()[r.oi],dT=Math.hypot(O.x-mx,O.z-mz),dR=Math.hypot(r.rel.x-mx,r.rel.z-mz);if(GD.oi!==r.oi){GD.oi=r.oi;GD.ph=0;GD.min=1e9}
  /* am Ausloesepunkt vorbei: ab jetzt Heimweg. Wer umdreht und neu anfliegt, bekommt wieder den Hinweg */
  GD.min=Math.min(GD.min,dR);if(!GD.ph&&(dR<900||GD.min<4000&&dR>GD.min+1500)){GD.ph=1;GD.out=Date.now()}
  if(GD.ph&&dT>12e3&&Date.now()-GD.out>20e3){if(Math.abs(turnTo(bear(O.x,O.z)))<25)GD.back=(GD.back||0)+1;else GD.back=0;if(GD.back>16){GD.ph=0;GD.back=0;GD.min=1e9}}
  const L=GD.ph?r.out:r.inn;if(!L||L.length<2)return null;let best=null,acc=0;for(let i=0;i<L.length-1;i++){const a=L[i],b=L[i+1],dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz);if(n<1)continue;const u=Math.max(0,Math.min(1,((mx-a.x)*dx+(mz-a.z)*dz)/n/n)),d=Math.hypot(a.x+dx*u-mx,a.z+dz*u-mz);if(!best||d<best.d-1)best={i,u,d,s:acc+n*u};acc+=n}
  if(!best)return null;let left=Math.max(2000,live.mv.v*8)+Math.min(8000,best.d*.6),i=best.i,u=best.u,x,z;for(;;i++,u=0){const a=L[i],b=L[i+1],n=Math.hypot(b.x-a.x,b.z-a.z),rest=n*(1-u);if(rest>=left||i===L.length-2){const f=Math.min(1,u+left/(n||1));x=a.x+(b.x-a.x)*f;z=a.z+(b.z-a.z)*f;break}left-=rest}
  const lay=L[i+1].l;let w;if(lay===0)w={g:lowAlt()};else{const s0=(GD.ph?r.dIn:0)+best.s,p=r.prof.reduce((a,b)=>Math.abs(b[0]-s0-2500)<Math.abs(a[0]-s0-2500)?b:a);w={a:altStep(Math.max(p[2],p[1]+(lay>1?2500:700)))}}
  return{hd:bear(x,z),w,off:best.d,ph:GD.ph,end:Math.hypot(L[L.length-1].x-mx,L[L.length-1].z-mz)<(GD.ph?4000:1200)}}
const altStep=v=>ALTS.find(a=>a>=v-100)||ALTS[ALTS.length-1];
function guide(){if(live.on&&ok()&&live.map===S.map&&nwGuide())return;if(!live.nav||!live.on||!ok()||!live.pos||!live.mv||live.mv.v<60||live.map!==S.map||!S.p||busy||live.ask)return;const now=Date.now();
  /* Gefahr zuerst: solange ein Ausweichkurs gilt oder gerade gewarnt wurde, keine zweite Richtung */
  if(gd.adv||gd.ev&&gd.evn>=2&&gd.ev.at-now<14e3||now-(gd.sp?.[0]||0)<8e3)return;
  const n=navGoal();if(!n||n.near||n.end)return;
  /* weit neben der Route: ab hier neu planen, statt quer durch eine Zone zurueckzufuehren */
  if(n.off>5000&&!n.ph&&now-(GD.re||0)>40e3){GD.re=now;S.here=1;live.from=live.pos;refresh(1);return}
  const t=turnTo(n.hd),b=(live.bad||[]).reduce((a,q)=>!a||Math.abs(q[0]-t)<Math.abs(a[0]-t)?q:a,null);if(n.off>2000&&Math.abs(t)>15&&b?.[1]>=2)return;const off=Math.abs(t),al=JSON.stringify(n.w),since=now-GD.t,first=!GD.t||GD.key!==GD.oi+'|'+GD.ph,moved=GD.hd==null?99:Math.abs(((n.hd-GD.hd)%360+540)%360-180);
  /* nur Hoehenstufen, die sich deutlich aendern */
  const big=GD.w&&(!!GD.w.g!==!!n.w.g||(n.w.g?n.w.g<GD.w.g*.6:Math.abs(n.w.a-GD.w.a)>=1000)),due=first||off>14&&(moved>12&&since>5e3||since>11e3)||big&&since>8e3||n.w.g&&live.agl>n.w.g*2+60&&since>15e3||live.nav>1&&since>20e3;if(!due||since<4e3)return;
  const ids=navIds(off>10?Math.sign(t):0,n.hd,n.w,first&&GD.ph?'n_out':null);if(!tell(ids,.5))return;GD.t=now;GD.hd=n.hd;GD.w=n.w;GD.key=GD.oi+'|'+GD.ph}
function tell(ids,prio){if(!snd.ac)return false;snd.vol=live.vol;return speak(ids,prio,null)}

/* ---------- Team ---------- */
/* key: Baustein ohne t_/u_. Bei "Toene" spielt nur, was wirklich einen Zeitpunkt meldet */
function teamCall(key,prio=2,tone=null){if(!live.pos||live.tv==='off')return;snd.vol=live.vol;if(live.tv==='tones'){if(tone)play([tone],prio);return}const id=(style()==='codes'?'u_':'t_')+key;if(!VO[id])return;
  /* laeuft gerade etwas gleich Wichtiges, kurz spaeter noch einmal, Zeitpunkte aber nie verspaetet */
  if(!speak([id],prio,tone)&&!/^(go|ready|min|half)/.test(key))setTimeout(()=>speak([id],prio,tone),2600)}
/* Auftrag begleiten: Zeit, Tempo, was die anderen gerade tun */
function teamGuide(){const q=TM.mine,s=tmLeft(q);if(!live.pos||!q||s==null||!tmSame()||nwBusy())return;const at=TM.plan.s.find(a=>a.g===q.g).at,A=TM.said,k=q.g+q.r;
  /* der Zeitpunkt darf sich beim Planen verschieben, ohne dass alles noch einmal kommt */
  if(A.k!==k||at>A.at+60e3&&A.go){TM.said={k,at,min:s<55,half:s<27,ready:s<8,go:s<-3,off:s<-14,mate:0,pace:0};return}A.at=at;const once=(n,c,key,p,t)=>{if(!A[n]&&c){A[n]=1;teamCall(key,p,t)}};
  /* was die anderen tun, hilft vor allem dem, der danach hineingeht */
  if(!A.mate&&q.r!=='bait'&&s>4){const o=TM.plan.o.filter(o=>o.g===q.g&&o.id!==q.id&&(o.r==='sat'&&q.r==='strike'||o.r==='sead'&&(q.r==='strike'||q.r==='sat')||o.r==='bait')).find(o=>{const l=(at+o.e*1e3-srv())/1e3;return l<-1&&l>-6});if(o){A.mate=1;teamCall('m_'+o.r,2,null)}}
  if(q.r==='cover')return;
  once('min',s<=61&&s>45,'min',2);once('half',s<=31&&s>20,'half',2);once('ready',s<=10.5&&s>2,q.r==='bait'?'ready_b':'ready',3,'team_ready');once('go',s<=.4&&s>-4,'go_'+q.r,4,'team_go');once('off',s<=(q.r==='bait'?-40:-9)&&s>-60,q.r==='bait'?'bdone':'off',3);
  if(s>65||s>33&&s<44){const p=tmDiff(q,s);if(p&&Date.now()-A.pace>25e3){A.pace=Date.now();teamCall(p>0?'late':'early',2)}}}
