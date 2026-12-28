'use strict';
/* Bei jeder Änderung hier und in index.html hochzählen, sonst zeigen Browser bis zu 10 Minuten alte Dateien */
const VER='?v=8';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const el=(t,a={},...c)=>{const e=document.createElement(t);for(const k in a){if(k==='on')for(const x in a.on)e.addEventListener(x,a.on[x]);else if(k==='html')e.innerHTML=a[k];else if(a[k]===true)e.setAttribute(k,'');else if(a[k]!==false&&a[k]!=null)e.setAttribute(k,a[k])}e.append(...c.flat().filter(x=>x!=null&&x!==false));return e};
const nf=(n,d=0)=>n.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}),km=m=>nf(m/1000,m<9950?1:0)+' km';
const brOf=r=>1+Math.floor(r/3)+[0,.3,.7][r%3],brT=r=>brOf(r).toFixed(1);
const ROM=['','I','II','III','IV','V','VI','VII','VIII','IX','X'];
const NAT={usa:'USA',germany:'Deutschland',ussr:'UdSSR',britain:'Großbritannien',japan:'Japan',china:'China',italy:'Italien',france:'Frankreich',sweden:'Schweden',israel:'Israel'};
const ROLE={sead:'SAM-Stellung',depot:'Depots',field:'Flugfeld',cas:'Frontziele',sea:'Schiffe',air:'Luftkampf'};
const KIND={main:'Hauptflugfeld',airfield:'Flugfeld',fuel:'Treibstofflager',ammo:'Munitionslager',base:'Fahrzeugdepot',strong:'Stützpunkt',sam_s:'SAM',sam_l:'SAM',ewr:'Frühwarnradar',cover:'Nahbereichsabwehr',spaa:'Nahbereichsabwehr',coast:'Küstenbatterie',mlrs:'Raketenartillerie',tbm:'Boden-Boden-Rakete',ship:'Kriegsschiff',convoy:'Konvoi',column:'Panzerkolonne'};
const SYS=[['m192_early','HAWK'],['m192','I-HAWK'],['m901','Patriot'],['samp_t','SAMP/T'],['chusam','Chu-SAM'],['5p85se','S-300PS'],['s_75','S-75'],['9a310m1','Buk-M1'],['9a310','Buk'],['buk_m3','Buk-M3']];
const GK={sarh:'Radar, vom Boden geführt',arh:'Radar, eigener Suchkopf',saclos:'Funkkommando',ir:'Infrarot',gun:'Kanone'};
const WK={arm:'Anti-Radar-Rakete',glide:'Gleitbombe',gps:'GPS-Bombe',lgb:'Laserbombe',tv:'TV/IR-Bombe',cruise:'Marschflugkörper',agm:'Luft-Boden-Rakete',drag:'Hochwiderstandsbombe',bomb:'Freifallbombe',cluster:'Streubombe',rocket:'Raketen',aam_arh:'Radar, Fire-and-Forget',aam_sarh:'Radar, halbaktiv',aam_ir:'Infrarot',aam_man:'Leitstrahl',asm:'Seezielrakete'};
const LAY=['Baumhöhe','2500 m','9000 m'],PH=['Early Game','Mid Game','Late Game'];
let D,M,W,P,S={view:'tree',nation:'usa',p:null,map:'archipelago',side:0,foe:'west',era:8,phase:0,oi:null,mode:0,zone:0,live:0,here:0,spots:[],spawn:null,force:null,fam:null,dead:[],hl:1,layers:{sam:1,air:1,obj:0,near:1,rings:0}};
let kills={},ranks=[],routes=[],alts=[],starts=[],heat={},busy=0,seq=0,pinMode=false,over=null,view=null,step=-1,openTip=null,profX=null;
try{kills=JSON.parse(localStorage.getItem('nefp-kills')||'{}');const o=JSON.parse(localStorage.getItem('nefp')||'{}');for(const k of['nation','map','side','foe','phase'])if(o[k]!=null)S[k]=o[k]}catch(e){}
const save=()=>{try{localStorage.setItem('nefp-kills',JSON.stringify(kills));localStorage.setItem('nefp',JSON.stringify({nation:S.nation,map:S.map,side:S.side,foe:S.foe,phase:S.phase,hash:S.p&&S.view==='plan'?[S.p,S.map,S.side,S.foe,S.era,S.phase].join('/'):undefined}))}catch(e){}
  if(S.p&&S.view==='plan')history.replaceState(null,'','#'+[S.p,S.map,S.side,S.foe,S.era,S.phase,S.oi??'',S.force||''].join('/'));else history.replaceState(null,'',location.pathname+location.search)};

/* ---------- Rechenkern im Hintergrund ---------- */
const wk=new Worker('js/engine.js'+VER),wait={};let wid=0;
wk.onmessage=e=>{const w=wait[e.data.id];delete wait[e.data.id];e.data.err?w[1](new Error(e.data.err)):w[0](e.data.r)};
wk.onerror=e=>note('Der Routenrechner konnte nicht starten: '+e.message);
const ask=(op,a={})=>new Promise((r,j)=>{const id=++wid;wait[id]=[r,j];wk.postMessage({op,id_:id,...a})});
const loaded={},imgs={};
function loadImg(src){return new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>j(new Error('Bild fehlt: '+src));i.src=src})}
async function needMap(id){return loaded[id]||=(async()=>{const [h,i]=await Promise.all([loadImg(`data/h_${id}.webp${VER}`),loadImg(`img/maps/${id}.webp`)]);imgs[id]=i;
  const c=el('canvas',{width:2048,height:2048}),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(h,0,0);await ask('map',{id,rgba:x.getImageData(0,0,2048,2048).data})})()}
function note(t){$('#busy').hidden=false;$('#busy').textContent=t}

/* ---------- Forschungsbaum ---------- */
const img=u=>`img/planes/${u.toLowerCase()}.webp`;
function slot(u,arr){const p=P[u],low=p.br<23;
  const b=el('button',{type:'button',class:`slot ${p.p?'p-'+p.p:''} ${low?'low':''} ${S.p===u?'sel':''} ${arr?'arr':''}`,'aria-disabled':low||null,title:low?`${p.n}: erst ab BR 8.7 im Modus erlaubt`:p.f,on:{click:e=>{e.stopPropagation();if(!low)pick(u)}}},el('img',{src:img(u),alt:'',loading:'lazy'}),el('span',{class:'n'+(p.n.length>14?' lg':'')},p.n),el('span',{class:'b'},brT(p.br)));return b}
function drawTree(){
  $('#nations').replaceChildren(...M.nations.map(n=>el('button',{type:'button',role:'tab','aria-selected':String(n.id===S.nation),on:{click:()=>{S.nation=n.id;save();drawTree();$('.treewrap').scrollTo(0,0)}}},el('img',{src:`img/flags/${n.id}.svg`,alt:''}),NAT[n.id])));
  $('#treeinfo').textContent='Such dein Flugzeug wie im Spiel. Nuclear Escalation braucht mindestens BR 8.7, darunter ist ausgegraut. Ränge I bis IV fehlen deshalb.';
  const ev=$('#showEvent').checked,n=M.nations.find(q=>q.id===S.nation),vis=it=>it.u.filter(u=>ev||!P[u].h||u===S.p);
  let cols=n.cols.map(c=>c.map(it=>({...it,v:vis(it)})).filter(it=>it.v.length)).filter(c=>c.length);
  const isP=c=>c.every(it=>P[it.v[0]].p);cols=[...cols.filter(c=>!isP(c)),...cols.filter(isP)];
  // Premium-Spalten mit vielen Flugzeugen je Rang auf mehrere Spalten verteilen
  const out=[];for(const c of cols){if(!isP(c)){out.push([c,0]);continue}const parts=[];const cnt={};for(const it of c){const i=Math.floor((cnt[it.rk]=(cnt[it.rk]||0)+1,cnt[it.rk]-1)/4);(parts[i]||=[]).push(it)}parts.forEach(p=>out.push([p,1]))}
  const rks=[...new Set(out.flatMap(([c])=>c.map(i=>i.rk)))].sort((a,b)=>a-b),g=$('#grid');
  g.style.gridTemplateColumns=`52px repeat(${out.length},170px)`;const ch=[];let seenPr=false;
  for(const r of rks){ch.push(el('div',{class:'rk'},ROM[r]));seenPr=false;
    out.forEach(([c,pr],ci)=>{const cell=el('div',{class:`cell ${pr?'pr':''} ${pr&&!seenPr?'pr1':''}`});if(pr)seenPr=true;
      c.forEach((it,i)=>{if(it.rk!==r)return;const arr=!pr&&i>0&&!it.x;
        if(it.v.length===1)return cell.append(slot(it.v[0],arr));
        const ps=it.v.map(u=>P[u]),b=el('button',{type:'button',class:`slot grp ${ps[0].p?'p-'+ps[0].p:''} ${ps.every(p=>p.br<23)?'low':''} ${it.v.includes(S.p)?'sel':''} ${arr?'arr':''}`,'aria-haspopup':'true',on:{click:e=>{e.stopPropagation();openGroup(b,it)}}},el('img',{src:img(it.i||it.v[0]),alt:'',loading:'lazy'}),el('span',{class:'n'},it.g),el('span',{class:'b'},[...new Set([Math.min(...ps.map(p=>p.br)),Math.max(...ps.map(p=>p.br))])].map(brT).join('–')));cell.append(b)});ch.push(cell)})}
  g.replaceChildren(...ch);
}
function openGroup(b,it){$('.gopen')?.remove();const g=$('#grid'),r=b.getBoundingClientRect(),q=g.getBoundingClientRect();
  const d=el('div',{class:'gopen',style:`left:${r.left-q.left-10}px;top:${r.top-q.top-10}px`},it.v.map(u=>slot(u)));g.append(d);$('button',d).focus()}
document.addEventListener('click',e=>{if(!e.target.closest('.gopen'))$('.gopen')?.remove();if(!e.target.closest('.search'))$('#hits').hidden=true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('.gopen')?.remove();$('#hits').hidden=true;closeTip();setPin(false)}});
const norm=s=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'');
let hi=0;function search(){const q=norm($('#q').value),h=$('#hits');if(!q){h.hidden=true;return}
  const nat={};M.nations.forEach(n=>n.cols.flat().forEach(i=>i.u.forEach(u=>nat[u]=n.id)));
  const r=Object.entries(P).filter(([u,p])=>p.br>=23&&(norm(p.f).includes(q)||norm(p.n).includes(q)||norm(u).includes(q))).sort((a,b)=>(norm(a[1].n).indexOf(q)&&1)-(norm(b[1].n).indexOf(q)&&1)||a[1].n.length-b[1].n.length).slice(0,12);hi=0;
  h.replaceChildren(...(r.length?r.map(([u,p],i)=>el('button',{type:'button',class:i?'':'on',on:{click:()=>{S.nation=nat[u];$('#q').value='';h.hidden=true;pick(u)}}},el('img',{src:img(u),alt:''}),el('span',{},p.n,el('i',{},` ${NAT[nat[u]]}`)),el('i',{},brT(p.br)))):[el('p',{},'Kein Flugzeug ab BR 8.7 mit diesem Namen.')]));h.hidden=false}
$('#q').addEventListener('input',search);
$('#q').addEventListener('keydown',e=>{const b=$$('#hits button');if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();b[hi]?.classList.remove('on');hi=Math.max(0,Math.min(b.length-1,hi+(e.key==='ArrowDown'?1:-1)));b[hi]?.classList.add('on');b[hi]?.scrollIntoView({block:'nearest'})}if(e.key==='Enter')b[hi]?.click()});
$('#showEvent').addEventListener('change',drawTree);
function show(v){S.view=v;$('#tree').hidden=v!=='tree';$('#plan').hidden=v!=='plan';$$('#steps button').forEach(b=>{b.toggleAttribute('aria-current',b.dataset.view===v);if(b.dataset.view==='plan')b.disabled=!S.p});if(v==='tree')drawTree();save();if(v==='plan')resize()}
$$('#steps button').forEach(b=>b.addEventListener('click',()=>show(b.dataset.view)));$('#toTree').addEventListener('click',()=>show('tree'));
$$('#mtabs button').forEach(b=>b.addEventListener('click',()=>{tab(b.dataset.p)}));
function tab(p){$('#plan').dataset.p=p;$$('#mtabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===p));if(p==='map')resize()}
function pick(u){const ch=S.p!==u;S.p=u;if(ch){S.force=null;S.era=eraOf(P[u].br);S.oi=null;S.mode=0}$('.gopen')?.remove();show('plan');tab('map');refresh();if(S.live&&!live.on)liveOn(1)}

/* ---------- Einsatzdaten ---------- */
const eraOf=r=>D.eras.findIndex(([a,b])=>r>=a&&r<=b);
const eraBR=i=>{const [a,b]=D.eras[i],lo=Math.max(a,23);return lo>=b?brT(lo):`${brT(lo)}–${b>=50?'max':brT(b)}`};
function erasFor(br){return D.eras.map((e,i)=>i).filter(i=>D.eras[i][1]>=br-3&&D.eras[i][0]<=br+3&&D.eras[i][1]>=23)}
/* Gegner-Ausrüstung "ost" = Team 1. Variante so wählen, dass das eigene Hauptfeld auf der gewählten Seite liegt */
function cfg(){const team=S.foe==='ost'?2:1,mp=D.maps[S.map];const loc=v=>mp.v[v].find(o=>o.k==='main'&&o.t===team);const a=loc('a'),sides=sideList();const v=Math.hypot(a.x-sides[S.side].x,a.z-sides[S.side].z)<5000?'a':'b';return{team,variant:v}}
function sideList(){const v=D.maps[S.map].v.a,m=[1,2].map(t=>v.find(o=>o.k==='main'&&o.t===t));const [a,b]=m;return[{x:a.x,z:a.z,n:comp(a.x-b.x,a.z-b.z)},{x:b.x,z:b.z,n:comp(b.x-a.x,b.z-a.z)}]}
const comp=(dx,dz,long=1)=>(long?['Norden','Nordosten','Osten','Südosten','Süden','Südwesten','Westen','Nordwesten']:['N','NO','O','SO','S','SW','W','NW'])[Math.round((Math.atan2(dx,dz)/(2*Math.PI)+1)*8)%8];
const objs=()=>D.maps[S.map].v[cfg().variant].concat(S.spots);
const baseN=()=>D.maps[S.map].v[cfg().variant].length;
const killKey=()=>[S.map,S.side,S.phase].join('|');
const compo=o=>D.comps[o.e[S.era]];
function sys(o){for(const [u] of compo(o))for(const [k,n] of SYS)if(u.includes(k))return n;return null}
function shortUnits(o){return compo(o).filter(([u])=>D.aa[u]?.w.length).map(([u,n])=>`${n>1?n+'× ':''}${D.aa[u].n.replace(/["„“]/g,'')}`).join(', ')}
function oname(o){if(o.me)return`${KIND[o.k]} (${o.live?'live':'markiert'})`;if(o.k==='sam_s'||o.k==='sam_l')return`${sys(o)||'SAM'} ${o.k==='sam_l'?'ABCDEFGH'[o.i-1]:o.i%10===9&&o.i>9?6:o.i}`;if(o.k==='main')return KIND.main;if(o.k==='ship')return compo(o).map(([u])=>D.aa[u]?.n)[0]||KIND.ship;return`${KIND[o.k]} ${o.i||''}`.trim()}
function weaponsOf(o){const b={};for(const [u] of compo(o))for(const w of D.aa[u]?.w||[])if(!b[w.k]||b[w.k].r<w.r)b[w.k]={...w,n:D.aa[u].n.replace(/["„“]/g,'')};return Object.values(b).sort((a,c)=>c.r-a.r)}
function params(){const p=P[S.p],c=p.cm||{},n=Object.values(c).reduce((a,b)=>a+b,0);const cc=n-(c.flare||0)-(c.flare_large||0),ff=n-(c.chaff||0)-(c.chaff_large||0);return{v0:p.v0,chaff:cc>0?1:0,flare:ff>0?1:0,rwr:p.rw?1:0,maw:p.maw?1:0,lo:p.lo?1:0,a2a:p.lo_.air&&p.lo_.air.w.some(([b])=>W[b].k==='aam_arh')?1:0}}
function band(o){const b=[];for(const [u] of compo(o)){const a=D.aa[u];if(a){if(o.k==='ewr')b.push(...a.sb);else if(!/chusam|samp/.test(u)&&a.w.length||/radar_(5n63|snr|an_mpq_(33|46|53))|fcs/.test(u))b.push(...a.tb)}}return b.includes(8)?8:b.includes(6)?6:5}
/* Anti-Radar-Raketen passen nur zu bestimmten Radarbändern, deshalb hängt die SEAD-Beladung vom Ziel ab */
/* Waffenfamilien. Welche für ein Ziel taugt, entscheidet der Rechner aus Risiko, Einfachheit und Wirkung */
const FAM={arm:'Anti-Radar-Rakete',ff:'GPS- und Gleitbomben',rak:'Ungelenkte Raketen',bom:'Ungelenkte Bomben',agm:'Infrarot-AGM',las:'Laser oder Handlenkung',asm:'Seezielrakete'};
const PREF={sead:['arm','ff','rak','bom','agm','las'],cas:['rak','bom','ff','agm','las'],depot:['bom','ff','rak','agm','las'],field:['bom','ff','las','rak'],sea:['asm','bom','agm','las','rak']};
const lo=k=>{const l=P[S.p].lo_;let v=l[k];if(typeof v==='string')v=l[v];return v||null};
const famKey=(f,role,b)=>f==='arm'?'arm_sead'+(b||8):f+'_'+role;
function loadFor(role,o){if(role==='air')return lo('air');const b=o&&roleOf(o.k)==='sead'?band(o):8;if(o&&roleOf(o.k)===role&&S.fam)return lo(famKey(S.fam,role,b));for(const f of PREF[role]){const l=lo(famKey(f,role,b));if(l)return l}return null}
const strike=l=>{const q=l?.w.find(([b])=>!W[b].k.startsWith('aam'));return q?{...W[q[0]],n_:q[1]}:null};
const GUN={f:'gun',k:'rocket',w:{m:0},n:20,gun:1};
/* Alle Waffen, die der Rechner je Zielart vergleichen darf */
function roleSet(){const R={};for(const role of['sead','cas','depot','field','sea']){const q=R[role]=[];for(const f of PREF[role])for(const b of f==='arm'?[8,6,5]:[null]){const w=strike(lo(famKey(f,role,b)));if(w)q.push({f,k:w.k,w:{r:w.r,l:w.l,m:w.m,v:P[S.p].v0},n:w.n_,...(b?{b}:{})})}if(!q.length&&role!=='field')q.push(GUN)}return R}
const roleOf=k=>k==='ship'?'sea':k==='convoy'||k==='column'?'cas':k==='sam_s'||k==='sam_l'||k==='ewr'?'sead':k==='airfield'||k==='main'?'field':['strong','cover','spaa','mlrs','tbm','coast'].includes(k)?'cas':'depot';
const st=()=>({map:S.map,...cfg(),era:S.era,phase:S.phase,P:params(),kills:kills[killKey()]||[],dead:S.dead,spawn:S.spawn,spots:S.spots,from:S.live&&live.from&&S.here?live.from:null});
const LV=r=>r<.3?0:r<.8?1:r<1.7?2:3,LVT=['Gut machbar','Riskant','Sehr riskant','Lass es'];

let lastCfg='',zones=null;
async function refresh(keep){const my=++seq,ck=[S.map,S.side,S.foe,S.era].join();if(ck!==lastCfg){lastCfg=ck;routes=[];ranks=[];heat={}}save();drawBar();drawLeft();busy=1;$('#busy').hidden=false;$('#busy').textContent='Rechne …';
  try{await needMap(S.map);if(my!==seq)return;if(!view||view.map!==S.map)fit();
    if(S.zone){zones=await ask('zones',{st:st()});if(my!==seq)return;zones.img=null;$('#busy').hidden=true;busy=0;drawLayers();drawZones();draw();return}
    const roles=roleSet(),s=st();
    const [rk,h]=await Promise.all([ask('rank',{st:s,roles}),ask('heat',{st:s,l:0})]);if(my!==seq)return;ranks=rk;heat={0:h};
    if(S.oi==null||!objs()[S.oi]||objs()[S.oi].t===cfg().team||S.dead.includes(S.oi))S.oi=best()?.oi??null;
    const pl=S.oi==null?{routes:[],alts:[]}:await ask('plan',{st:s,oi:S.oi,roles,force:S.force});if(my!==seq)return;routes=pl.routes;alts=pl.alts;starts=pl.starts||[];S.fam=pl.f||null;
    routes.sort((a,b)=>a.risk-b.risk);{const q=routes[0]&&alts.find(q=>q.f===S.fam),k=routes[0]&&ranks.find(q=>q.oi===S.oi);if(q)q.risk=routes[0].risk;if(k&&!S.force)k.risk=routes[0].risk}if(!keep||S.mode>=routes.length)S.mode=0;step=-1;
    if(routes[0])S.hl=mainLayer(routes[S.mode]);
    await heatFor(S.hl);if(my!==seq)return;drawLayers();
    $('#busy').hidden=true;busy=0;drawLeft();drawRight();if(!keep)fitRoute();draw()
  }catch(e){if(my===seq){console.error(e);note('Fehler beim Rechnen: '+String(e.message).split('\n')[0])}}}
const mainLayer=r=>{const d=[0,0,0];r.legs.forEach(l=>{if(!l.ph&&l.seen.length)d[l.l]+=l.d});return d.some(x=>x)?d.indexOf(Math.max(...d)):r.rel.l};
async function heatFor(l){if(!heat[l])heat[l]=await ask('heat',{st:st(),l});heat.img=null}
function best(){const site=q=>['sam_s','sam_l'].includes(objs()[q.oi].k),ok=ranks.filter(r=>r.risk<1);return ok.find(q=>site(q)&&q.risk<.7)||ok[0]||[...ranks].sort((a,b)=>a.risk-b.risk)[0]}

/* ---------- Kopfzeile über der Karte ---------- */
function sel(label,val,opts,fn){return el('label',{},label,el('select',{on:{change:e=>fn(e.target.value)}},opts.map(([v,t])=>el('option',{value:v,selected:String(v)===String(val)},t))))}
function drawBar(){const reset=()=>{S.oi=null;S.force=null;S.dead=[];S.spots=[];S.spawn=null;zones=null;closeTip()};
  $('#mapbar').replaceChildren(
    el('div',{class:'seg'},[['Route planen',0],['Wo kann ich fliegen?',1]].map(([t,z])=>el('button',{type:'button','aria-pressed':String(S.zone===z),on:{click:()=>{if(S.zone===z)return;S.zone=z;closeTip();$('#profile').hidden=!!z;refresh(1).then(()=>{z?fit():fitRoute();draw()});setTimeout(resize)}}},t)),el('button',{type:'button','aria-pressed':String(!!S.live),on:{click:()=>liveOn(S.live?0:1)}},'Live')),
    sel('Karte',S.map,Object.entries(D.maps).map(([k,m])=>[k,m.n]),v=>{S.map=v;reset();view=null;refresh()}),
    sel('Mein Hauptflugfeld liegt im',S.side,sideList().map((s,i)=>[i,s.n]),v=>{S.side=+v;reset();refresh()}),
    sel('Gegner hat',S.foe,[['west','NATO-SAMs (HAWK, Patriot)'],['ost','Ost-SAMs (S-75, Buk, S-300)']],v=>{S.foe=v;reset();refresh()}),
    sel('Match-BR',S.era,erasFor(P[S.p].br).map(i=>[i,eraBR(i)]),v=>{S.era=+v;S.oi=null;S.force=null;refresh()}),
    sel('Phase',S.phase,PH.map((t,i)=>[i,t]),v=>{S.phase=+v;refresh(1)}))}

/* ---------- Links: Flugzeug und Beladung ---------- */
function foeKinds(){const k={sarh:0,arh:0,saclos:0,ir:0,gun:0},t=cfg().team;for(const o of objs())if(o.t!==t&&o.k!=='ship')for(const w of weaponsOf(o))k[w.k]++;return k}
function cmAdvice(p){const c=p.cm||{},g=(...k)=>k.reduce((a,b)=>a+(c[b]||0),0),mix=g('mix','mix_large'),ch=g('chaff','chaff_large'),fl=g('flare','flare_large'),pod=g('pod_mix','pod_mix_large','pod_chaff','pod_chaff_large');
  const k=foeKinds(),radar=k.sarh+k.arh,share=radar===0?.35:S.era>=6?.65:S.era>=3?.6:.55;
  if(!mix&&!ch&&!fl&&!pod)return el('div',{},el('p',{},'Dieses Flugzeug hat keine eingebauten Flares oder Düppel. Bleib tief, meide Infrarot-SAMs und nimm bei jedem Raketenalarm sofort Deckung im Gelände.'));
  const tot=mix+ch+fl,want=Math.max(ch,Math.min(tot-fl,Math.round(tot*share))),mc=want-ch,F=tot-want;const box=el('div',{});
  if(tot){box.append(el('div',{class:'bar'},want?el('i',{class:'c',style:`flex:${want}`},`${want} Düppel`):null,F?el('i',{class:'f',style:`flex:${F}`},`${F} Flares`):null));
    box.append(el('p',{},!mix?'Die Aufteilung ist bei diesem Flugzeug fest.':want&&F?`Beides mitnehmen, Einstellung „gemischt“${want>F*1.4?' mit mehr Düppel':''}.`:'Ein Typ reicht hier.'))}
  if(pod)box.append(el('p',{class:'mu'},`Dazu ${pod} in Behältern an den Pylonen, falls montiert.`));
  box.append(el('p',{class:'mu',style:'margin-top:6px'},radar?'Düppel helfen gegen die radargeführten SAMs und gegen Radarraketen der Jäger. Flares brauchst du gegen Infrarotraketen.':'Die großen Gegner-SAMs sind hier funkgelenkt, dagegen wirken Düppel kaum. Deshalb mehr Flares.'));return box}
function drawLeft(){const p=P[S.p],o=S.oi!=null?objs()[S.oi]:null,role=S.role&&S.roleFor===S.oi?S.role:o?roleOf(o.k):'depot';
  const l=loadFor(role,o),alt=l,r=routes[S.mode];
  const warn=!p.rw?'Kein Radarwarner':`Radarwarner${p.maw?' und Raketenwarner':''}`;
  const blind=[];if(p.rw){const tm=cfg().team;for(const q of objs())if(q.t!==tm&&(q.k==='sam_s'||q.k==='sam_l')&&!p.rw.includes(band(q))){const n=sys(q);if(!blind.includes(n))blind.push(n)}}
  const t=r?r.dist/1000/(p.v0*.85)*60:0,fuel=r?Math.ceil(t*1.35+6):0,fo=[20,30,45,60].find(x=>x>=fuel)||60;
  const kids=[el('div',{class:'hero'},p.hi?el('img',{src:`img/hero/${S.p.toLowerCase()}.webp`,alt:p.f}):null,el('h2',{},p.f),el('dl',{class:'facts'},el('dt',{},'BR (Realistisch)'),el('dd',{},brT(p.br)),el('dt',{},'Tempo im Tiefflug'),el('dd',{},`etwa ${nf(Math.round(p.v0/50)*50)} km/h`),el('dt',{},'Warnung'),el('dd',{},warn,blind.length?el('span',{class:'rd'},`, meldet aber nicht: ${blind.join(', ')}`):null),p.lo?el('dt',{},'Tarnung'):null,p.lo?el('dd',{},'Radar sieht dich deutlich später'):null),el('button',{class:'link',type:'button',style:'margin-top:8px',on:{click:()=>show('tree')}},'Anderes Flugzeug'))];
  const here=o&&role===roleOf(o.k);
  const sec=el('div',{class:'sec'},el('h3',{},here?`Bewaffnung für ${oname(o)}`:'Bewaffnung'),el('div',{class:'seg'},Object.keys(ROLE).map(k=>el('button',{type:'button','aria-pressed':String(k===role),disabled:!loadFor(k,o),on:{click:()=>{S.role=k;S.roleFor=S.oi;drawLeft()}}},ROLE[k]))));
  if(alt&&alt.w.length){sec.append(el('ul',{class:'wl'},alt.w.map(([b,n])=>el('li',{},el('b',{},n+'×'),el('span',{},W[b].n),el('i',{},WK[W[b].k])))));
    if(alt.s.length>1)sec.append(el('div',{class:'pyl','aria-label':'Pylone von links nach rechts'},[...alt.s].sort((a,b)=>b[0]-a[0]).map(([s,b,n,pd])=>el('div',{class:b?(W[b].k.startsWith('aam')?'a':'g'):'t'},el('small',{},s),b?`${n>1?n+'× ':''}${W[b].n}`:pd==='T'?'Zielbehälter':'Behälter'))));
    if(o&&role==='sead'&&alt.w.length&&W[alt.w[0][0]].bd&&W[alt.w[0][0]].bd.length<4)sec.append(el('p',{class:'am',style:'margin-top:8px'},`Genau diese Variante nehmen: Sie passt zum Radar von ${oname(o)}. Andere Varianten schalten es nicht auf.`));
    if(alt.mods.length)sec.append(el('p',{class:'mu',style:'margin-top:8px'},'Freischalten: '+alt.mods.join(', ')))}
  else sec.append(el('p',{style:'margin-top:10px'},'Keine passenden Außenlasten. Mit der Bordkanone kannst du Nahbereichsabwehr und Depots angreifen, sonst bleibt der Luftkampf.'));
  kids.push(sec,el('div',{class:'sec'},el('h3',{},'Flares und Düppel'),cmAdvice(p)));
  if(r)kids.push(el('div',{class:'sec'},el('h3',{},'Treibstoff'),el('p',{},p.fl&&fo>p.fl?`Voll tanken (${p.fl} min).`:`${fo} Minuten.`),el('p',{class:'mu'},`Die Route ist ${km(r.dist)} lang und dauert etwa ${nf(Math.max(1,Math.round(t)))} Minuten. Der Rest ist Reserve.`)));
  $('#left').replaceChildren(...kids)}

/* ---------- Rechts: Urteil, Routen, Schritte ---------- */
const lvEl=r=>el('span',{class:'lv lv'+LV(r)},LVT[LV(r)]);
function sideMid(){const q=objs().filter(o=>o.t===cfg().team&&(o.k==='airfield'||o.k==='main'));return[q.reduce((a,o)=>a+o.x,0)/q.length,q.reduce((a,o)=>a+o.z,0)/q.length]}
function around(o){const t=cfg().team;let b=[],s=[];objs().forEach((q,i)=>{if(q.t===t||q===o||S.dead.includes(i))return;const d=Math.hypot(q.x-o.x,q.z-o.z);for(const w of weaponsOf(q)){if((q.k==='sam_s'||q.k==='sam_l')&&d<w.r){b.push([q,d]);break}if(d<w.r&&w.r<31000&&q.k!=='sam_s'&&q.k!=='sam_l'){s.push([q,d]);break}}});return{b,s}}
function why(o){const a=around(o),t=[];if(a.b.length)t.push(`${a.b.length} weitere SAM-Stellung${a.b.length>1?'en':''} decken das Ziel`);if(a.s.length)t.push(`${a.s.length}× Nahbereichsabwehr in Reichweite`);return t.join(', ')||'steht allein'}
function legWhy(l,once=new Set()){const O=objs(),t=[],tip=(k,s)=>once.has(k)?'':(once.add(k),' '+s);
  const nm=q=>['sarh','arh'].includes(q.k)||O[q.oi].k==='ship'||O[q.oi].k==='sam_s'||O[q.oi].k==='sam_l'?oname(O[q.oi]):`${D.aa[q.u].n.replace(/["„“]/g,'')} bei ${oname(O[q.oi])}`;
  const uniq=a=>{const s=new Set();return a.filter(q=>!s.has(q.oi)&&s.add(q.oi))};const seen=uniq(l.seen),hid=uniq(l.hid);
  const rad=seen.filter(q=>q.k==='sarh'||q.k==='arh'),cmd=seen.filter(q=>q.k==='saclos'),ir=seen.filter(q=>q.k==='ir'),gun=seen.filter(q=>q.k==='gun');
  const list=(a,n=2)=>a.slice(0,n).map(q=>`${nm(q)} (${km(q.d)})`).join(', ')+(a.length>n?` und ${a.length-n} weitere`:'');
  const low=l.l===0&&l.l0===0;
  if(rad.length)t.push(`Sichtlinie zu ${list(rad)}.`+(low?tip('r','So tief bleiben: knapp über den Bäumen, über Wasser unter 20 m. Dann verlieren dich diese Raketen meist.'):tip('R','Bei Raketenalarm sofort 90° querlegen, Düppel und runter auf Baumhöhe.')));
  const sh=rad.find(q=>O[q.oi].k==='ship');if(sh){const o=O[sh.oi],mx=(l.a[0]+l.b[0])/2,mz=(l.a[1]+l.b[1])/2,p=(o.p||[[o.x,o.z]]).slice().sort((a,b)=>Math.hypot(a[0]-mx,a[1]-mz)-Math.hypot(b[0]-mx,b[1]-mz))[0],bg=Math.round((Math.atan2(p[0]-mx,p[1]-mz)*180/Math.PI+360)%360),c2=Math.cos((l.hdg-bg)*Math.PI/180)**2;
    t.push(c2<.3?`Du fliegst quer zum Schiff. Genau so halten, dann verliert dich sein Radar.`:`Hier fliegst du nicht quer zum Schiff. Kommt eine Rakete, sofort auf Kurs ${HD((bg+90)%360)} oder ${HD((bg+270)%360)} drehen, bis sie vorbei ist.`)}
  if(cmd.length)t.push(`In Reichweite von ${list(cmd)}.`+tip('c','Funkgelenkt, Düppel helfen nicht: ganz tief, nicht geradeaus, schnell vorbei.'));
  if(ir.length)t.push(`In Reichweite von ${list(ir)}.`+tip('i','Infrarot: Nachbrenner aus, Flares vorbeugend.'));
  if(gun.length&&!cmd.length&&!ir.length)t.push(`Flak: ${list(gun)}.`+tip('g','Leicht schlängeln.'));
  if(!seen.length&&hid.length){const h=[...new Set(hid.map(q=>oname(O[q.oi])))];t.push(`Gelände verdeckt dich vor ${h.slice(0,2).join(' und ')}${h.length>2?` und ${h.length-2} weiteren`:''}.`)}
  if(low&&!l.sea&&l.val>=25)t.push(`Hier liegt ein Tal oder Flussbett, im Schnitt ${nf(Math.round(l.val/5)*5)} m tiefer als die Umgebung.`+tip('v','Bleib im tiefsten Teil und folge seinen Kurven statt der geraden Linie.'));
  if(l.net)t.push('Achtung, Deckung hilft hier nur halb: Ein anderes Radar sieht dich und kann Raketen mit eigenem Suchkopf auch hinter dem Berg auf dich lenken.');
  const many=new Set(seen.filter(q=>q.k!=='gun').map(q=>q.oi)).size;if(many>1)t.push(mmTip(many,once));
  if(l.rf>.05&&l.rf/l.d*1000>.009)t.push('Hier kreuzt eine typische Jägerroute des Gegners.'+tip('j','Kopf drehen und nicht steigen.'));
  for(let i=t.length;i--;)if(!t[i])t.splice(i,1);
  if(!t.length)t.push(l.sea?'Übers Wasser, keine Stellung in Reichweite.':'Keine Stellung in Reichweite.');return t}
function mmTip(n,once){if(once.has('m'))return'';once.add('m');return P[S.p].mm?`${n} Stellungen können hier gleichzeitig feuern: Manövermodus auf keinen Fall einschalten. Weichst du der ersten Rakete voll gezogen aus, fehlt dir das Tempo für die zweite. Weit ziehen, Tempo halten, Gelände suchen.`:`${n} Stellungen können hier gleichzeitig feuern: Nicht voll ziehen. Ohne Tempo trifft dich die zweite Rakete.`}
const startN=(i,O)=>i<0?'deine Position':oname(O[i]);
function altT(l){if(l.l0!==l.l)return l.l>l.l0?`steigen auf ${LAY[l.l]}`:`sinken auf ${LAY[l.l]}`;return l.l?LAY[l.l]:l.sea?'unter 20 m übers Wasser':'auf Baumhöhe'}
const HD=h=>String(h).padStart(3,'0')+'°';
function attack(r,o,L,l){const w=l?.w.map(([b,n])=>[W[b],n]).find(([w])=>!w.k.startsWith('aam')),n=w?.[1]||0,nm=w?w[0].n:'Bordkanone',d=km(r.rel.d),t=[],site=o.k==='sam_s'||o.k==='sam_l',R=r.rel;
  const arh=weaponsOf(o).some(q=>q.k==='arh'),low=R.l===0,cc=P[S.p].cc||0,field=o.k==='airfield'||o.k==='main';
  switch(L.gun?'gun':L.k){
    case'arm':t.push(`Nur so weit hochziehen, bis das Radar aufschaltet. Bei ${d} feuern, sofort wieder runter.`);t.push(site?(arh?`Diese Stellung strahlt meist weiter. ${n>=2?'Feuere 2 bis 3 '+nm+' dicht hintereinander, damit eine durchkommt.':'Eine einzelne Rakete wird oft abgefangen.'}`:'Nicht früher schießen: Sie schaltet das Radar vor weit gestarteten Raketen ab. Erst unter etwa 10 km reicht die Flugzeit nicht mehr zum Abschalten.'):'Das Frühwarnradar steht nach 15 Minuten wieder.');break;
    case'asm':t.push(`Kurz hochziehen, Schiff aufschalten, bei ${d} feuern und sofort quer abdrehen. Die Rakete fliegt allein.`);if(n>1)t.push(`Alle ${n} dicht hintereinander, einzelne werden abgefangen.`);break;
    case'glide':case'cruise':t.push(`Ziel vorher als Punkt markieren. ${low?'Kurz auf 300 bis 500 m ziehen und bei':'Bei'} ${d} ${n>4?'alle '+n+' in einer Welle':'alles in einem Zug'} abwerfen. Dann sofort abdrehen.`);t.push('Einzeln wird sie abgefangen, viele auf einmal kommen durch. Die Reichweite hängt stark von Höhe und Tempo ab, achte auf die Anzeige im HUD.');break;
    case'gps':t.push(`Ziel als Punkt markieren, bei ${d} im leichten Steigflug abwerfen und abdrehen. Die Bombe findet allein hin.`);break;
    case'lgb':case'tv':t.push(`Ziel im Behälter aufschalten, bei ${d} abwerfen.`);t.push(L.k==='lgb'?'Laser an lassen, bis die Bombe trifft. Dabei seitlich wegdrehen, nicht aufs Ziel zufliegen.':'Nach dem Abwurf abdrehen.');break;
    case'agm':t.push(`Aus der Deckung kurz hochziehen, aufschalten und bei ${d} feuern.`);t.push(w&&w[0].g==='optical'?'Den Lock brauchst du nur bis zum Abschuss. Danach sofort abdrehen und runter, die Rakete fliegt allein weiter. Wirst du vorher beschossen: abbrechen.':'Achtung: Das Ziel muss bis zum Einschlag markiert bleiben. Nur machen, wenn dich gerade niemand beschießt.');t.push(site?'Zuerst das Radar, dann die Werfer.':'Zuerst die Flugabwehr, dann die Fahrzeuge.');break;
    case'gun':t.push('Tief anfliegen, 2 km vorher auf 200 m ziehen, flach stechen und mit der Kanone angreifen. Ein Durchgang, nicht kreisen.');break;
    case'rocket':t.push(`Auf Baumhöhe anfliegen und erst bei ${d} auf etwa 100 m ziehen, nur bis du das Ziel siehst.`);t.push(`${cc&2?'Den Zielpunkt im HUD (CCIP) aufs Ziel legen':'Ohne Zielrechner etwas über das Ziel halten'} und sofort ${n>8?'in langen Salven':'alles'} feuern. Spätestens bei 1 km abdrehen und wieder runter, nicht drüberfliegen.`);break;
    case'bomb':if(low){t.push('Nicht im Tiefstflug werfen, sonst trifft dich die eigene Explosion. 3 km vorher auf 500 m ziehen und flach stechen.');t.push(`${cc&1?'Mit dem Zielpunkt im HUD (CCIP) werfen':'Ohne Zielrechner spät werfen, wenn das Ziel unter der Nase verschwindet'}${field?', als Reihe längs über die Bahn':n>2?', als kurze Reihe':''}. Dann abtauchen.`)}else t.push(cc&4?'Ziel markieren und mit CCRP im Horizontalflug werfen, dann abdrehen.':'Im flachen Stechflug werfen und abdrehen.');break;
    case'cluster':t.push('Auf Baumhöhe anfliegen, 2 km vorher auf 200 m ziehen.');t.push(`${cc&1?'Mit CCIP':'Kurz vor dem Ziel'} ${n>2?'alle als Reihe':'alles'} über die Stellung legen. Das deckt viel Fläche ab, du musst nicht genau treffen.`);break;
    default:t.push(`Auf Baumhöhe bleiben, erst kurz vor dem Ziel auf 50 bis 80 m, damit die Bomben scharf werden. ${cc&1?'Mit CCIP':'Kurz bevor das Ziel unter der Nase verschwindet'} ${n>1?'alle '+n+' als Reihe':'die Bombe'} direkt über dem Ziel abwerfen. Der Bremsschirm gibt dir Zeit wegzukommen.`)}
  const sec2=l?.w.map(([b,n])=>[W[b],n]).find(([q])=>q.k==='rocket'&&q!==w?.[0]);if(site&&sec2&&L.k==='arm')t.push(`Ist das Radar weg, mit den ${sec2[1]} ${sec2[0].n} die Werfer aufräumen.`);
  if(o.k==='convoy'||o.k==='column'){t.push(`Die Kolonne fährt: Position kurz vor dem Anflug prüfen und ${L.k==='gps'||L.k==='glide'?'den Punkt ein Stück voraus setzen':'längs zur Straße angreifen, dann treffen Streuung und Reihe mehrere Fahrzeuge'}.`);t.push(o.k==='column'?'Zuerst BMPs und Flugabwehr, Kampfpanzer brauchen direkte Treffer.':'Zuerst das vorderste Fahrzeug, dann die Mitte.')}
  if(o.k==='strong'){const v=(o.vh?.[S.era]||[]).map(([n,c])=>`${c}× ${n}`).join(', ');if(v)t.push(`Dort stehen ${v}. ${['rocket','drag','bomb'].includes(L.k)?'Auf die leichten Fahrzeuge zielen, Kampfpanzer überstehen Beinahetreffer.':''}`)}
  if(site){const ls=compo(o).filter(([u])=>/launcher/.test(u)).reduce((a,[,n])=>a+n,0);t.push(`Radar zuerst: Es bringt 100 Punkte, und ohne Radar schießt die Stellung nicht mehr. ${ls?`Die ${ls} Werfer`:'Die Werfer'} bringen je 30. Zerstörte Teile kommen nicht wieder.`)}
  if(o.k==='airfield'||o.k==='main')t.push('Ein zerstörtes Flugfeld bringt 1000 Punkte und einen Startplatz weniger für den Gegner. Rechne mit mehreren Anflügen.');
  if(['fuel','ammo','base'].includes(o.k))t.push('Das Depot wird nach 15 Minuten repariert.');
  return{h:`${nm} auf ${oname(o)}`,t}}
function merged(legs){const o=[];for(const l of legs){const p=o[o.length-1];const dh=p?Math.abs((l.hdg-p.hdg+540)%360-180):99;if(p&&p.ph===l.ph&&p.l===l.l&&l.l0===l.l&&p.l0===p.l&&(dh<14||(l.d<3200||p.d<2500)&&dh<60)){p.b=l.b;p.d+=l.d;p.rs+=l.rs;p.rf+=l.rf;p.sea=p.sea&&l.sea;p.hdg=Math.round((Math.atan2(l.b[0]-p.a[0],l.b[1]-p.a[1])*180/Math.PI+360)%360);const mg=(a,b)=>{const m={};for(const q of[...a,...b])if(!m[q.oi+q.k]||m[q.oi+q.k].d>q.d)m[q.oi+q.k]=q;return Object.values(m).sort((x,y)=>x.d-y.d)};p.seen=mg(p.seen,l.seen);p.hid=mg(p.hid,l.hid).filter(q=>!p.seen.some(s=>s.oi===q.oi))}else o.push({...l})}return o}
function stepsOf(r){const O=objs(),o=O[r.oi],p=P[S.p],role=roleOf(o.k),l=loadFor(role,o),L=S.fam==='gun'?GUN:{k:strike(l)?.k},out=[],ls=merged(r.legs),inn=ls.filter(q=>!q.ph),back=ls.filter(q=>q.ph),once=new Set();
  const nm=i=>oname(O[i])+(O[i].k==='main'?'':' ('+comp(O[i].x-o.x,O[i].z-o.z)+' vom Ziel)');
  inn.forEach((q,i)=>out.push({pt:q.a,h:(i?'':`Start: ${startN(r.start,O)}. `)+`Kurs ${HD(q.hdg)}, ${km(q.d)}, ${altT(q)}`,t:legWhy(q,once)}));
  if(!inn.length)out.push({pt:r.inn[0]&&[r.inn[0].x,r.inn[0].z],h:`Start: ${startN(r.start,O)}. Direkt nach dem Abheben feuern`,t:[r.start<0?'Du bist schon in Reichweite.':'Die Waffe reicht vom Platz aus bis zum Ziel.']});
  const a=attack(r,o,L,l);out.push({pt:[r.rel.x,r.rel.z],hit:1,h:a.h,t:a.t,k:`Zielkurs ${HD(r.rel.hdg)}, Abstand ${km(r.rel.d)}`});
  back.forEach((q,i)=>out.push({pt:q.a,back:1,h:`${i?'':'Weg hier. '}Kurs ${HD(q.hdg)}, ${km(q.d)}, ${altT(q)}`,t:i===0?['Hart abdrehen, Düppel und Flares im Wechsel, volle Leistung.',...legWhy(q,once).slice(0,2)]:legWhy(q,once)}));
  out.push({pt:r.out.length?[r.out[r.out.length-1].x,r.out[r.out.length-1].z]:null,back:1,h:`Landen: ${oname(O[r.home])}`,t:[r.home===r.start?'Vom selben Platz kannst du eine Weile nicht neu starten. Für den nächsten Einsatz ein anderes Feld wählen.':'Nachladen und nächstes Ziel aus der Liste nehmen.']});return out}
function famWhy(q,o,w){const sp=o.sp?.[S.era]||0,d=km(q.d),site=o.k==='sam_s'||o.k==='sam_l';
  switch(q.f){case'gun':return'Nur aus nächster Nähe.';
    case'arm':return`Schuss ab ${d}, fliegt allein, kein Überflug.`;
    case'ff':return`Punkt markieren, ab ${d} abwerfen und abdrehen.`;
    case'rak':return`Feuern ab etwa ${d}, kein Aufschalten, kein Überflug.`;
    case'bom':return(w.k==='drag'?'Auf Baumhöhe drüber, Bremsschirm.':w.k==='cluster'?'Tief drüber, deckt viel Fläche.':'Du musst dafür auf 500 m hoch.')+(site&&sp?sp<=120?' Die Stellung steht eng, eine Reihe trifft mehrere.':sp<=140?' Ziel auf das Radar, die Werfer stehen etwas abseits.':` Die Werfer stehen rund ${Math.round(sp/10)*10} m vom Radar weg, du triffst nur einen Teil.`:'');
    case'agm':return`Ab ${d}, aber vor dem Schuss aufschalten und Lock halten.`;
    default:return'Bis zum Einschlag führen, unter Beschuss kaum machbar.'}}
function drawRight(){const box=$('#right'),r=routes[S.mode],O=objs();if(S.oi==null||!r){box.replaceChildren(liveSec()||'',el('div',{class:'sec'},el('p',{},'Für dieses Flugzeug lässt sich kein Ziel erreichen. Wähle ein anderes Startfeld oder eine andere Karte.')));liveBox();return}
  const o=O[S.oi],c=['var(--grn)','#ffd24d','#ff9450','var(--red)'][LV(r.risk)],low=r.legs.filter(l=>!l.ph&&l.l===0).reduce((a,l)=>a+l.d,0)/Math.max(1,r.dIn);
  const names=routes.map((q,i)=>i===0?'Sicherste Route':q.dist===Math.min(...routes.map(x=>x.dist))?'Kürzeste Route':'Ausweichroute');
  const main=r.air>r.sam?'Die größte Gefahr sind hier Jäger, nicht SAMs.':'Die größte Gefahr sind hier die SAMs.';
  const v=LV(r.risk),bestT=ranks.filter(q=>q.oi!==S.oi&&q.risk<r.risk*.6)[0];
  const kids=[el('div',{class:'sec'},el('h3',{},`Ziel: ${oname(o)}`),el('div',{class:'say',style:`--c:${c}`},el('p',{},lvEl(r.risk),v===3?`. ${why(o)[0].toUpperCase()+why(o).slice(1)}.`:`. ${main}`),v===3&&bestT?el('p',{style:'margin-top:4px'},'Besser: ',el('button',{class:'link',type:'button',on:{click:()=>target(bestT.oi)}},oname(O[bestT.oi]))):null),
    S.fam==='gun'?el('p',{style:'margin-bottom:8px'},'Als reiner Jäger geht dieses Ziel nur mit der Kanone. Mehr Punkte bringt dir Luftkampf über der eigenen SAM-Linie, dort wo die orangen Pfeile enden.'):null,
    el('p',{},el('b',{},'Flughöhe: '),low>.6?'knapp über den Bäumen, über Wasser unter 20 m':r.rel.l===0&&!r.legs.some(l=>l.l)?'knapp über den Bäumen, über Wasser unter 20 m':r.rel.l===0?`erst ${LAY[Math.max(0,...r.legs.map(l=>l.l))]}, ${low>.15?'vor der Front':'erst kurz vor dem Ziel'} runter auf Baumhöhe (über Wasser unter 20 m)`:LAY[r.rel.l]),
    el('div',{class:'rt',style:'margin-top:12px'},routes.map((q,i)=>el('button',{type:'button','aria-pressed':String(i===S.mode),on:{click:async()=>{S.mode=i;step=-1;S.hl=mainLayer(q);await heatFor(S.hl);drawLayers();drawLeft();drawRight();fitRoute();draw()}}},el('b',{},names[i]),lvEl(q.risk),el('span',{class:'mu'},`${km(q.dIn)} bis zum Ziel, etwa ${Math.max(1,Math.round(q.dIn/1000/(P[S.p].v0*.85)*60))} min`)))))];
  if(alts.length)kids.push(el('div',{class:'sec'},el('h3',{},'Waffe für dieses Ziel'),el('div',{class:'rt'},alts.slice(0,5).map((q,i)=>{const w=q.f==='gun'?null:strike(lo(famKey(q.f,roleOf(o.k),band(o))));return el('button',{type:'button','aria-pressed':String(q.f===S.fam),on:{click:()=>{S.force=q.f;S.role=null;refresh()}}},el('b',{},w?`${w.n_}× ${w.n}`:'Bordkanone'),lvEl(q.risk),el('span',{class:'mu'},(i===0?'Empfohlen. ':'')+famWhy(q,o,w)))}))));
  if(starts.length>1&&r.start>=0){const f=[...starts].sort((a,b)=>(a.risk+a.km*.004)-(b.risk+b.km*.004)),mn=Math.min(...f.map(q=>q.risk));
    kids.push(el('div',{class:'sec'},el('h3',{},'Von wo starten?'),el('div',{class:'rt'},f.slice(0,5).map((q,i)=>{const sp=O[q.i],mid=sideMid();return el('button',{type:'button','aria-pressed':String(q.i===r.start),on:{click:()=>{S.spawn=q.i;refresh(1)}}},el('b',{},`${oname(sp)} (${comp(sp.x-mid[0],sp.z-mid[1],1)})`),el('span',{class:'mu'},`${q.km} km Anflug`),el('span',{class:'mu'},(i===0?'Empfohlen. ':'')+(q.risk<mn+.05?'Weg so sicher wie von den besten Feldern.':`Weg gefährlicher, Risiko +${nf(q.risk-mn,1)}.`)))}),S.spawn!=null?el('button',{type:'button',on:{click:()=>{S.spawn=null;refresh(1)}}},'Automatisch wählen'):null)))}
  const sp=r.steps||=stepsOf(r);kids.push(el('div',{class:'sec'},el('h3',{},'So fliegst du'),el('ol',{class:'fp'},sp.map((s,i)=>el('li',{class:(s.hit?'hit ':'')+(i===step?'on':''),on:{mouseenter:()=>{step=i;draw()},mouseleave:()=>{step=-1;draw()}}},el('b',{class:'h'},s.h),s.k?el('p',{class:'am'},s.k):null,s.t.map(t=>el('p',{class:s.hit?'':'mu'},t)))))));
  const k=foeKinds(),tips=[];if(k.sarh+k.arh)tips.push('Radar-SAM (HAWK, Patriot, S-300, Buk, SAMP/T): runter auf Baumhöhe, über Wasser unter 20 m. Düppel, 90° zur Rakete drehen.');if(k.saclos)tips.push('Funkgelenkt (Osa, Roland, Pantsir, Crotale, S-75): Düppel helfen nicht. Ganz tief bleiben, hart kurven oder hinter einen Hügel.');if(k.ir)tips.push('Infrarot (Strela, Stinger): Nachbrenner aus, Flares, wegdrehen.');tips.push('Jäger hinter dir: nicht steigen. Über die eigene SAM-Linie zurückziehen, die schießt auf Verfolger.');
  tips.unshift(P[S.p].mm?'Manövermodus: im SAM-Gebiet aus lassen. Einschalten nur, wenn genau eine Rakete kommt, sie dicht dran ist und danach niemand mehr schießt. Sofort wieder aus und Tempo holen.':'Nur so hart ziehen wie nötig. Wer der ersten Rakete mit vollem Zug ausweicht, hat für die nächste kein Tempo mehr. Dieses Flugzeug hat keinen Manövermodus.');
  kids.push(el('div',{class:'sec'},el('h3',{},'Wenn eine Rakete kommt'),el('ul',{class:'x'},tips.map(t=>el('li',{},t)))));
  const row=q=>el('li',{},el('button',{type:'button','aria-pressed':String(q.oi===S.oi),on:{click:()=>target(q.oi)}},el('span',{},oname(O[q.oi])),lvEl(q.risk),el('span',{class:'mu'},`${nf(q.pts)} Punkte, ${why(O[q.oi])}`)));
  const good=ranks.filter(q=>LV(q.risk)<3).slice(0,7),bad=ranks.filter(q=>['sam_s','sam_l','airfield','main','ewr'].includes(O[q.oi].k)&&LV(q.risk)===3).sort((a,b)=>b.risk-a.risk).slice(0,5);
  kids.push(el('div',{class:'sec'},el('h3',{},'Lohnende Ziele'),good.length?el('ul',{class:'tl'},good.map(row)):el('p',{},'Mit diesem Flugzeug gibt es hier gerade kein sicheres Ziel. Flieg Luftkampf über der eigenen Linie oder warte, bis SAMs gefallen sind.')));
  if(bad.length)kids.push(el('div',{class:'sec'},el('h3',{},'Finger weg'),el('ul',{class:'tl'},bad.map(row))));
  kids.push(el('div',{class:'sec'},el('h3',{},'Gegnerische Jäger'),el('p',{class:'mu'},'Das Spiel veröffentlicht keine Flugwege. Die orangen Pfeile sind eine Schätzung aus Startfeldern, Front und Spielphase. Trag ein, wo es dich erwischt, dann weichen die Routen dort aus.'),el('div',{class:'seg',style:'margin-top:10px'},el('button',{type:'button','aria-pressed':String(pinMode),on:{click:()=>{setPin(!pinMode);if(pinMode)tab('map')}}},'Abschuss eintragen'),(kills[killKey()]||[]).length?el('button',{type:'button',on:{click:()=>{delete kills[killKey()];refresh(1)}}},`${kills[killKey()].length} löschen`):null)));
  box.replaceChildren(...[liveSec(),...kids].filter(Boolean));liveBox()}
function target(oi){if(S.zone){S.zone=0;$('#profile').hidden=false;setTimeout(resize)}S.oi=oi;S.force=null;S.role=null;closeTip();refresh();$('#right').scrollTop=0}
function setPin(b){pinMode=b;$('#map').classList.toggle('pin',b);if(b)note('Tippe auf die Stelle, wo du abgeschossen wurdest');else if(!busy)$('#busy').hidden=true;if(routes.length)drawRight()}

/* ---------- Karte ---------- */
const cv=$('#map'),cx=cv.getContext('2d');let CW=0,CH=0,dpr=1;
function resize(){const b=$('#mapbox').getBoundingClientRect();if(!b.width)return;dpr=Math.min(2,devicePixelRatio||1);const first=!CW;CW=b.width;CH=b.height;cv.width=CW*dpr;cv.height=CH*dpr;if(D&&S.p){if(!view||first)routes.length?fitRoute():fit();draw()}}
new ResizeObserver(resize).observe($('#mapbox'));
function fit(){const m=D.maps[S.map];if(!CW)return;const [a,b,c,d]=bbox(objs().filter(o=>o.k!=='ship').map(o=>[o.x,o.z]));zoomTo(a,b,c,d)}
const bbox=q=>[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))];
function zoomTo(a,b,c,d){const pad=1.16;view={map:S.map,x:(a+c)/2,z:(b+d)/2,s:Math.min(CW/((c-a)*pad+4000),CH/((d-b)*pad+4000),.02)}}
function fitRoute(){const r=routes[S.mode];if(!r||!CW)return;const o=objs()[r.oi];zoomTo(...bbox([...r.inn,...r.out].map(p=>[p.x,p.z]).concat([[o.x,o.z]])))}
const X=x=>(x-view.x)*view.s+CW/2,Z=z=>CH/2-(z-view.z)*view.s,ux=p=>(p-CW/2)/view.s+view.x,uz=p=>(CH/2-p)/view.s+view.z;
function heatImg(){if(heat.img)return heat.img;const h=heat[S.hl]||heat[0];if(!h)return null;const n=h.n,c=el('canvas',{width:n,height:n}),x=c.getContext('2d'),d=x.createImageData(n,n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const s=S.layers.sam?Math.min(1,h.sam[j*n+i]/.16):0,a=S.layers.air?Math.min(1,h.air[j*n+i]):0,k=((n-1-j)*n+i)*4;
    const as=s>.02?.10+.45*Math.sqrt(s):0,aa=a>.12?.5*(a-.12):0,t=as+aa*(1-as);if(!t)continue;d.data[k]=(238*as+255*aa*(1-as))/t;d.data[k+1]=(60*as+150*aa*(1-as))/t;d.data[k+2]=(52*as+30*aa*(1-as))/t;d.data[k+3]=t*255}
  x.putImageData(d,0,0);return heat.img=c}
let raf=0;function draw(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;paint();paintProfile()})}
function txt(t,x,y,c='#fff',f=600,sz=13,al='center'){cx.font=`${f} ${sz}px BSC,sans-serif`;cx.textAlign=al;cx.textBaseline='middle';cx.lineWidth=3.5;cx.lineJoin='round';cx.strokeStyle='#0c1216dd';cx.strokeText(t,x,y);cx.fillStyle=c;cx.fillText(t,x,y)}
function arrow(x,y,a,s,c){cx.save();cx.translate(x,y);cx.rotate(a);cx.beginPath();cx.moveTo(s,0);cx.lineTo(-s*.7,s*.72);cx.lineTo(-s*.7,-s*.72);cx.closePath();cx.fillStyle=c;cx.fill();cx.restore()}
function visible(o){const L=S.layers;if(o.me)return true;if(!S.zone&&S.oi!=null&&o===objs()[S.oi])return true;if(['sam_s','sam_l','airfield','main','ewr'].includes(o.k))return true;if(o.k==='ship')return true;if(o.k==='cover'||o.k==='spaa')return L.near&&view.s>.0055;return !!L.obj}
function mark(o,i,t){const x=X(o.x),y=Z(o.z);if(x<-40||y<-40||x>CW+40||y>CH+40)return;const foe=o.t!==t,dead=S.dead.includes(i),c=dead?'#7d8a93':foe?'#f0564a':'#59b2f2',z=Math.max(.8,Math.min(1.35,view.s/.007)),r=8*z;cx.lineWidth=1.6;cx.strokeStyle='#0c1216';cx.fillStyle=c;cx.globalAlpha=dead?.6:foe?1:.85;cx.beginPath();
  if(o.k==='airfield'||o.k==='main'){const q=o.rw?.[0],a=q?Math.atan2(-(q[3]-q[1]),q[2]-q[0]):0;cx.save();cx.translate(x,y);cx.rotate(a);const w=(o.k==='main'?15:12)*z,h=3.6*z;cx.rect(-w,-h,2*w,2*h);cx.fill();cx.stroke();cx.setLineDash([4,4]);cx.beginPath();cx.moveTo(-w+3,0);cx.lineTo(w-3,0);cx.strokeStyle='#fff';cx.lineWidth=1.3;cx.stroke();cx.restore();cx.setLineDash([])}
  else if(o.k==='sam_s'||o.k==='sam_l'){const q=o.k==='sam_l'?r*1.35:r*1.1;cx.moveTo(x,y-q);cx.lineTo(x+q,y+q*.8);cx.lineTo(x-q,y+q*.8);cx.closePath();cx.fill();cx.stroke()}
  else if(o.k==='ewr'){cx.arc(x,y,r*.95,0,7);cx.fill();cx.stroke();cx.beginPath();cx.arc(x,y,r*.42,0,7);cx.fillStyle='#0c1216';cx.fill()}
  else if(o.k==='cover'||o.k==='spaa'){cx.arc(x,y,r*.48,0,7);cx.fill();cx.stroke()}
  else if(o.k==='ship'){cx.moveTo(x-r,y-r*.3);cx.lineTo(x+r,y-r*.3);cx.lineTo(x+r*.55,y+r*.5);cx.lineTo(x-r*.55,y+r*.5);cx.closePath();cx.fill();cx.stroke()}
  else{cx.rect(x-r*.62,y-r*.62,r*1.24,r*1.24);cx.fill();cx.stroke()}
  if(dead){cx.beginPath();cx.moveTo(x-r,y-r);cx.lineTo(x+r,y+r);cx.moveTo(x+r,y-r);cx.lineTo(x-r,y+r);cx.lineWidth=2.4;cx.strokeStyle='#e6ecef';cx.stroke()}
  cx.globalAlpha=1;const lab=o.me||(o.k==='sam_s'||o.k==='sam_l')&&foe?view.s>.0042:view.s>.012&&o.k!=='cover'&&o.k!=='spaa';
  if(lab&&(i!==S.oi||S.zone))txt(oname(o),x,y+r*1.9+3,foe?'#ffd3ce':'#cfe8fb',500,13)}
function paint(){if(!view||!CW||!D)return;const m=D.maps[S.map],c=cfg(),O=objs(),r=routes[S.mode];cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,CW,CH);
  const x0=X(-m.half),y0=Z(m.half),w=2*m.half*view.s;cx.imageSmoothingQuality='high';if(imgs[S.map]){cx.drawImage(imgs[S.map],x0,y0,w,w);cx.fillStyle='#0c12163d';cx.fillRect(x0,y0,w,w)}
  if(S.zone){if(zones)cx.drawImage(zoneImg(),x0,y0,w,w)}else{const h=heatImg();if(h&&(S.layers.sam||S.layers.air))cx.drawImage(h,x0,y0,w,w)}
  const A=m.area;cx.setLineDash([9,7]);cx.strokeStyle='#ffffff66';cx.lineWidth=1.2;cx.strokeRect(X(A[0]),Z(A[3]),(A[2]-A[0])*view.s,(A[3]-A[1])*view.s);cx.setLineDash([]);
  if(!S.zone&&S.layers.air&&heat[0]){const seen=[];for(const L of heat[0].lines){const ax=X(L.a[0]),ay=Z(L.a[1]),bx=X(L.b[0]),by=Z(L.b[1]),a=Math.atan2(by-ay,bx-ax);if(L.w<.5)continue;cx.beginPath();cx.moveTo(ax+(bx-ax)*.12,ay+(by-ay)*.12);cx.lineTo(bx,by);cx.strokeStyle='#ff9d3aa6';cx.lineWidth=1+2*L.w;cx.stroke();arrow(bx,by,a,6+4*L.w,'#ff9d3a')}}
  if(S.layers.rings)O.forEach((o,i)=>{if(o.t===c.team||S.dead.includes(i)||o.k==='cover'||o.k==='spaa'||o.k==='ship')return;const g=weaponsOf(o)[0];if(!g)return;cx.beginPath();cx.arc(X(o.x),Z(o.z),g.r*view.s,0,7);cx.strokeStyle='#f0564a77';cx.lineWidth=1.2;cx.stroke()});
  O.forEach((o,i)=>{if(visible(o))mark(o,i,c.team)});
  paintLive();
  if(openTip&&openTip.x!=null){const x=X(openTip.x),y=Z(openTip.z);cx.beginPath();cx.arc(x,y,7,0,7);cx.lineWidth=5;cx.strokeStyle='#0c1216';cx.stroke();cx.lineWidth=2.4;cx.strokeStyle='#fff';cx.stroke()}
  if(r&&!S.zone){const o=O[r.oi],line=(pts,back)=>{const seg=(col,wd,dash)=>{for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];cx.beginPath();cx.moveTo(X(a.x),Z(a.z));cx.lineTo(X(b.x),Z(b.z));cx.setLineDash(dash?(b.l===0&&a.l===0?[]:b.l===2?[3,7]:[11,7]):[]);cx.strokeStyle=col;cx.lineWidth=wd;cx.lineCap='round';cx.stroke()}};seg('#0c1216',back?5.5:8,0);seg(back?'#e6ecef':'#ffb52e',back?2.2:4,1);cx.setLineDash([]);
      for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=X(b.x)-X(a.x),dy=Z(b.z)-Z(a.z);if(Math.hypot(dx,dy)>34)arrow(X(a.x)+dx*.55,Z(a.z)+dy*.55,Math.atan2(dy,dx),back?6:8.5,back?'#e6ecef':'#ffb52e')}};
    line(r.out,1);line(r.inn,0);
    cx.beginPath();cx.moveTo(X(r.rel.x),Z(r.rel.z));cx.lineTo(X(o.x),Z(o.z));cx.setLineDash([5,5]);cx.strokeStyle='#ff6d61';cx.lineWidth=2.4;cx.stroke();cx.setLineDash([]);
    const x=X(o.x),y=Z(o.z);cx.beginPath();cx.arc(x,y,18,0,7);cx.moveTo(x-25,y);cx.lineTo(x-13,y);cx.moveTo(x+13,y);cx.lineTo(x+25,y);cx.moveTo(x,y-25);cx.lineTo(x,y-13);cx.moveTo(x,y+13);cx.lineTo(x,y+25);cx.strokeStyle='#0c1216';cx.lineWidth=5;cx.stroke();cx.strokeStyle='#ff6d61';cx.lineWidth=2.4;cx.stroke();
    txt(oname(o),x,y+35,'#ffd3ce',600,15);
    (r.steps||=stepsOf(r)).forEach((s,i)=>{if(!s.pt||(s.back&&i!==step&&view.s<.012))return;const px=X(s.pt[0]),py=Z(s.pt[1]),on=i===step;cx.beginPath();cx.arc(px,py,on?14:10.5,0,7);cx.fillStyle=s.hit?'#f0564a':s.back?'#e6ecef':'#ffb52e';cx.fill();cx.lineWidth=2;cx.strokeStyle='#0c1216';cx.stroke();cx.font=`600 ${on?16:13}px BSC`;cx.textAlign='center';cx.textBaseline='middle';cx.fillStyle=s.hit?'#fff':'#1b1405';cx.fillText(i+1,px,py+.5)});
    if(profX!=null){const q=posAt(r,profX);if(q){cx.beginPath();cx.arc(X(q[0]),Z(q[1]),7,0,7);cx.fillStyle='#fff';cx.fill();cx.lineWidth=3;cx.strokeStyle='#0c1216';cx.stroke()}}}
  for(const p of kills[killKey()]||[]){const x=X(p[0]),y=Z(p[1]);cx.lineWidth=6;for(const s of['#0c1216','#ff9d3a']){cx.beginPath();cx.moveTo(x-7,y-7);cx.lineTo(x+7,y+7);cx.moveTo(x+7,y-7);cx.lineTo(x-7,y+7);cx.strokeStyle=s;cx.stroke();cx.lineWidth=3}}
  // Maßstab
  const kmp=[1,2,5,10,20,50].find(k=>k*1000*view.s>70)||50,wd=kmp*1000*view.s;cx.fillStyle='#e6ecef';cx.fillRect(CW-wd-14,CH-14,wd,2.5);txt(kmp+' km',CW-14-wd/2,CH-24,'#e6ecef',500,13)}
function posAt(r,d){let s=0;for(const l of r.legs){if(s+l.d>=d){const f=(d-s)/l.d;return[l.a[0]+(l.b[0]-l.a[0])*f,l.a[1]+(l.b[1]-l.a[1])*f]}s+=l.d}return null}
function nearest(px,py){let b=null,bd=20;objs().forEach((o,i)=>{if(!visible(o))return;const d=Math.hypot(X(o.x)-px,Z(o.z)-py)-(o.k==='cover'||o.k==='spaa'?-6:0);if(d<bd){bd=d;b=i}});return b}
function tipHtml(i,open){const o=objs()[i],mine=o.t===cfg().team,ws=weaponsOf(o),q=ranks.find(r=>r.oi===i);
  const k=[el('h3',{},(mine?'Eigen: ':'')+oname(o))];if(ws.length)k.push(...ws.slice(0,3).map(w=>el('p',{},`${w.n}: ${km(w.r)}`,el('span',{class:'mu'},` ${GK[w.k]}`))));
  if(q)k.push(el('p',{},lvEl(q.risk),`, ${nf(q.pts)} Punkte`));
  if(o.k==='ship'&&!mine)k.push(el('p',{class:'mu'},'Nicht auf das Schiff zufliegen. Quer dazu, 90°, trifft es kaum.'));
  if(!mine&&o.k!=='ship')k.push(el('p',{class:'mu'},why(o)[0].toUpperCase()+why(o).slice(1)+'.'));
  if(open){const row=el('div',{class:'row'});if(!mine&&(roleOf(o.k)!=='sea'||PREF.sea.some(f=>lo(f+'_sea'))))row.append(el('button',{class:'btn pri',type:'button',on:{click:()=>target(i)}},'Route hierhin'));
    if(o.live);else if(o.me)row.append(el('button',{class:'btn',type:'button',on:{click:()=>delSpot(i)}},'Löschen'));
    else if(!mine&&!['airfield','main'].includes(o.k))row.append(el('button',{class:'btn',type:'button',on:{click:()=>kill(i)}},S.dead.includes(i)?'Steht wieder':'Ist zerstört'));
    if(mine&&['airfield','main'].includes(o.k))row.append(el('button',{class:'btn pri',type:'button',on:{click:()=>{S.spawn=S.spawn===i?null:i;closeTip();refresh()}}},S.spawn===i?'Startfeld automatisch wählen':'Hier starte ich'));
    if(row.children.length)k.push(row)}return k}
function placeTip(i,open){const t=$('#tip'),o=objs()[i];t.replaceChildren(...tipHtml(i,open));t.hidden=false;t.classList.toggle('open',!!open);const x=X(o.x),y=Z(o.z),w=t.offsetWidth,h=t.offsetHeight;t.style.left=Math.max(6,Math.min(CW-w-6,x+18))+'px';t.style.top=Math.max(6,Math.min(CH-h-6,y-h/2))+'px'}
function kill(i){const d=S.dead.includes(i);S.dead=d?S.dead.filter(x=>x!==i):[...S.dead,i];closeTip();refresh(1)}
/* Eigene Punkte: was der Spieler auf der Karte gesehen hat */
const SPOT=[['convoy','Konvoi'],['column','Panzer/BMPs'],['spaa','Flugabwehr'],['sam_s','SAM'],['ship','Schiff'],['base','Depot/Gebäude']];
function addSpot(k,x,z){const t=cfg().team,B=D.maps[S.map].v[cfg().variant],none=D.comps.findIndex(c=>!c.length);
  const src={spaa:'cover',sam_s:'sam_s',ship:'ship'}[k],all=src==='ship'?[B,...Object.values(D.maps).map(m=>m.v.a)].flat():B;const like=src&&all.find(o=>o.k===src&&o.t!==t&&(src!=='ship'||o.c==='frigate'));
  S.spots=[...S.spots,{k,t:3-t,i:1,me:1,x:Math.round(x),z:Math.round(z),e:like?like.e:D.eras.map(()=>none)}];target(baseN()+S.spots.length-1)}
function delSpot(i){S.spots=S.spots.filter((_,j)=>j!==i-baseN());S.oi=null;closeTip();refresh(1)}
const ZN=['Grün: hier kannst du fliegen','Gelb: geht, aber nur ganz tief','Rot: nur kurz durch','Tiefrot: gar nicht erst versuchen','Tiefrot, bleibt so'],ZC=['#4fbf67','#f2cf3f','#ef5a3c','#8f0f1c','#4a0710'];
function maxAlt(q){return q.top>5000?null:Math.floor(q.top*.8/10)*10}
async function spotTip(x,z){const my=openTip={x,z},t=$('#tip'),q=await ask('probe',{st:st(),x,z});if(openTip!==my)return;const O=objs(),lowT=q.wa?'15 bis 20 m':'knapp über den Bäumen (20 bis 30 m)',m=maxAlt(q),out=q.cls===9;
  const k=[];if(!out){k.push(el('h3',{},el('span',{class:'sw',style:`display:inline-block;margin-right:8px;background:${ZC[q.cls]}`}),ZN[q.cls]));
    k.push(el('p',{},el('b',{},'Höhe: '),m==null?`beliebig, keine SAM reicht hierher`:m>40?`mindestens ${q.wa?15:25} m, höchstens ${nf(m)} m über ${q.wa?'Wasser':'Grund'}`:`${lowT}. Das Radar sieht dich trotzdem${q.cls===0?', trifft dich so tief aber kaum':''}`));
    if(q.cls>q.own)k.push(el('p',{class:'mu'},'Der Fleck selbst ist ruhiger, aber der Weg dorthin führt durch SAM-Feuer.'));
    if(!q.wa&&q.ld>90&&q.dip>=20)k.push(el('p',{},`${nf(q.ld)} m Richtung ${HD(q.lh)} liegt der Boden ${nf(q.dip)} m tiefer (Tal oder Flussbett). Die Farbe gilt dort unten, `+(q.here>q.cls?'hier oben ist es gefährlicher.':'dort bist du am besten verdeckt.')));
    if(q.by.some(b=>b.net))k.push(el('p',{class:'mu'},'Der Berg schützt hier nur halb: Ein anderes Radar sieht dich und lenkt Raketen mit eigenem Suchkopf hierher.'));
    if(q.air>.45)k.push(el('p',{class:'mu'},'Hier sind viele Gegnerjäger unterwegs.'));
    if(q.by.length){k.push(el('p',{style:'margin-top:7px'},q.cls===4?'Flugfeld-Abwehr kommt immer wieder. Außerdem feuern:':'Wird besser, wenn das hier weg ist:'));
      for(const b of q.by){const o=O[b.oi],perm=o.k==='airfield'||o.k==='main';k.push(el('p',{style:'display:flex;gap:8px;align-items:center;margin-top:4px'},el('span',{style:'flex:1'},`${oname(o)}, ${km(b.d)}`),perm?el('span',{class:'mu'},'kommt wieder'):o.me?null:el('button',{class:'btn',type:'button',on:{click:()=>kill(b.oi)}},'Zerstört')))}}}
  k.push(el('p',{style:'margin-top:9px',class:'mu'},'Was siehst du hier?'),el('div',{class:'row',style:'margin-top:4px'},SPOT.map(([s,n])=>el('button',{class:'btn',type:'button',on:{click:()=>addSpot(s,x,z)}},n))));
  t.replaceChildren(...k);t.hidden=false;t.classList.add('open');const w=t.offsetWidth,h=t.offsetHeight,sx=X(x),sy=Z(z);t.style.left=Math.max(6,Math.min(CW-w-6,sx+16))+'px';t.style.top=Math.max(6,Math.min(CH-h-6,sy-h/2))+'px';draw()}
function drawZones(){const O=objs(),z=zones,pct=v=>v>0&&v<.01?'unter 1 %':Math.round(v*100)+' %';
  const leg=[['mindestens 15 m über Wasser, 25 m über Land. Die Höchsthöhe zeigt ein Klick.'],['Radar sieht dich. Über Wasser 15 bis 20 m, über Land knapp über den Bäumen.'],['Nahbereichsabwehr oder mehrere SAMs. Nur quer durch und ohne Umwege, auf Baumhöhe.'],['Erst wieder, wenn die SAMs dort zerstört sind.'],['Flugfeld-Abwehr, die immer wieder auftaucht. Daran änderst du nichts.']];
  const kids=[el('div',{class:'sec'},el('h3',{},'Wo kann ich fliegen?'),el('p',{class:'mu',style:'margin-bottom:10px'},'Gilt für den Tiefflug. Klick auf die Karte für Höhe und Grund.'),el('ul',{class:'zl'},ZN.map((n,i)=>el('li',{},el('i',{style:`background:${ZC[i]}`}),el('div',{},el('b',{},n),el('span',{class:'mu'},` ${pct(z.cnt[i])}`),el('p',{class:'mu'},leg[i][0]))))))];
  const op=z.open.filter(q=>!O[q.oi].me);if(op.length)kids.push(el('div',{class:'sec'},el('h3',{},'Diese Stellungen sperren am meisten'),el('p',{class:'mu',style:'margin-bottom:8px'},'Hak ab, was zerstört ist. Die Zonen rechnen sofort neu.'),el('ul',{class:'tl kl'},op.map(q=>{const o=O[q.oi],perm=o.k==='airfield'||o.k==='main';return el('li',{},el('span',{},el('b',{},oname(o)),el('span',{class:'mu'},` öffnet ${nf(q.km2)} km²`)),perm?el('span',{class:'mu'},'kommt wieder'):el('button',{class:'btn',type:'button',on:{click:()=>kill(q.oi)}},'Zerstört'))}))));
  if(S.dead.length)kids.push(el('div',{class:'sec'},el('h3',{},'Zerstört'),el('ul',{class:'tl kl'},S.dead.map(i=>el('li',{},el('span',{},oname(O[i])),el('button',{class:'btn',type:'button',on:{click:()=>kill(i)}},'Steht wieder'))))));
  $('#right').replaceChildren(...[liveSec(),...kids].filter(Boolean));liveBox()}
function zoneImg(){if(zones.img)return zones.img;const n=zones.n,f=4,c=el('canvas',{width:n*f,height:n*f}),x=c.getContext('2d'),d=x.createImageData(n*f,n*f),RGB=ZC.map(h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))),A=[.42,.46,.56,.74,.84];
  for(let j=0;j<n*f;j++)for(let i=0;i<n*f;i++){const k=zones.cls[(n-1-(j/f|0))*n+(i/f|0)];if(k===9)continue;const q=(j*n*f+i)*4,p=RGB[k];d.data[q]=p[0];d.data[q+1]=p[1];d.data[q+2]=p[2];d.data[q+3]=255*(k===4&&((i+j)>>2)%3===0?.45:A[k])}
  x.putImageData(d,0,0);return zones.img=c}
function closeTip(){openTip=null;$('#tip').hidden=true}
const ptr=new Map();let moved=0,pinch=0;
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.offsetX,e.offsetY]);moved=0;pinch=0});
cv.addEventListener('pointermove',e=>{if(!view)return;const p=ptr.get(e.pointerId);if(!p){const n=nearest(e.offsetX,e.offsetY);cv.classList.toggle('hit',n!=null);if(openTip==null){if(n!=null&&e.pointerType==='mouse')placeTip(n);else $('#tip').hidden=true}return}
  if(ptr.size===2){const o=[...ptr.entries()].find(([k])=>k!==e.pointerId)[1],d0=Math.hypot(p[0]-o[0],p[1]-o[1]),d1=Math.hypot(e.offsetX-o[0],e.offsetY-o[1]);zoomAt(d1/d0,(e.offsetX+o[0])/2,(e.offsetY+o[1])/2);moved=99}
  else{const dx=e.offsetX-p[0],dy=e.offsetY-p[1];moved+=Math.abs(dx)+Math.abs(dy);if(moved>5){view.x-=dx/view.s;view.z+=dy/view.s;closeTip();draw()}}
  ptr.set(e.pointerId,[e.offsetX,e.offsetY])});
const up=e=>{const was=ptr.has(e.pointerId);ptr.delete(e.pointerId);if(!was||moved>5||e.type==='pointercancel'||!view)return;const x=e.offsetX,y=e.offsetY;
  if(pinMode){const k=killKey(),L=kills[k]||=[],i=L.findIndex(p=>Math.hypot(X(p[0])-x,Z(p[1])-y)<14);i>=0?L.splice(i,1):L.push([Math.round(ux(x)),Math.round(uz(y))]);if(!L.length)delete kills[k];setPin(false);refresh(1);return}
  const n=nearest(x,y);if(n==null){if(openTip!=null){closeTip();draw();return}if(loaded[S.map])spotTip(ux(x),uz(y));return}openTip=n;placeTip(n,1)};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('pointerleave',()=>{if(openTip==null)$('#tip').hidden=true});
function zoomAt(f,x,y){const wx=ux(x),wz=uz(y);view.s=Math.max(CW/600000,Math.min(.12,view.s*f));view.x=wx-(x-CW/2)/view.s;view.z=wz-(CH/2-y)/view.s;closeTip();draw()}
cv.addEventListener('wheel',e=>{e.preventDefault();if(view)zoomAt(Math.exp(-e.deltaY*.0014),e.offsetX,e.offsetY)},{passive:false});
cv.addEventListener('keydown',e=>{const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(k&&view){e.preventDefault();view.x+=k[0]*60/view.s;view.z+=k[1]*60/view.s;draw()}if(e.key==='+')zoomAt(1.3,CW/2,CH/2);if(e.key==='-')zoomAt(1/1.3,CW/2,CH/2)});
$$('#zoom button').forEach(b=>b.addEventListener('click',()=>{const z=+b.dataset.z;z?zoomAt(z>0?1.5:1/1.5,CW/2,CH/2):(routes.length?fitRoute():fit(),draw())}));
function drawLayers(){const c=(k,t,col)=>el('label',{},el('input',{type:'checkbox',checked:!!S.layers[k],on:{change:e=>{S.layers[k]=e.target.checked?1:0;heat.img=null;draw()}}}),el('span',{class:'sw',style:`background:${col}`}),t);
  $('#layers').replaceChildren(el('details',{open:$('#layers details')?.open||false},el('summary',{},'Anzeige und Legende'),el('div',{style:'display:grid;gap:4px;margin-top:6px'},c('sam','SAM sieht dich','#f0564a'),el('select',{'aria-label':'Flughöhe für die SAM-Abdeckung',style:'height:30px',on:{change:async e=>{S.hl=+e.target.value;await heatFor(S.hl);draw()}}},['im Tiefflug','in 2500 m Höhe','in 9000 m Höhe'].map((t,i)=>el('option',{value:i,selected:i===S.hl},t))),c('air','Jägerrouten (geschätzt)','#ff9d3a'),c('rings','Reichweitenringe','#f0564a66'),c('near','Nahbereichsabwehr','#f0564a'),c('obj','Depots und Front','#c9d4db'))))}

/* ---------- Höhenprofil ---------- */
const pc=$('#prof'),px=pc.getContext('2d');
function paintProfile(){const b=pc.getBoundingClientRect(),r=routes[S.mode];if(!b.width)return;const w=b.width,h=b.height;pc.width=w*dpr;pc.height=h*dpr;px.setTransform(dpr,0,0,dpr,0,0);if(!r)return;const q=r.prof,L=46,R=12,T=26,B=20,mx=Math.max(900,...q.map(p=>Math.max(p[1],p[2])))*1.12,x=d=>L+d/r.dist*(w-L-R),y=a=>T+(1-Math.max(0,a)/mx)*(h-T-B),C=['#6cc57c','#ffd24d','#ff9450','#ff5a4c'];
  px.font='500 13px BSC,sans-serif';px.textBaseline='middle';
  // Jaegerverkehr als Band oben
  for(let i=1;i<q.length;i++){const f=q[i][5];if(f>.25){px.fillStyle=`rgba(255,157,58,${Math.min(.85,f)})`;px.fillRect(x(q[i-1][0]),T-6,Math.max(1,x(q[i][0])-x(q[i-1][0])+.6),4)}}
  px.beginPath();px.moveTo(x(0),y(0));q.forEach(p=>px.lineTo(x(p[0]),y(p[1])));px.lineTo(x(r.dist),y(0));px.closePath();px.fillStyle='#4a5a50';px.fill();
  px.lineWidth=3;px.lineCap='round';for(let i=1;i<q.length;i++){if(q[i][0]<q[i-1][0])continue;px.beginPath();px.moveTo(x(q[i-1][0]),y(q[i-1][2])-1);px.lineTo(x(q[i][0]),y(q[i][2])-1);px.strokeStyle=C[q[i][3]];px.stroke()}
  px.fillStyle='#9fb0bb';px.textAlign='right';const stp=[200,500,1000,2000,5000].find(s=>mx/s<=4)||5000;for(let a=0;a<mx*.95;a+=stp){px.fillText(a?nf(a)+' m':'0',L-6,y(a));px.fillStyle='#33424e88';px.fillRect(L,y(a),w-L-R,1);px.fillStyle='#9fb0bb'}
  px.textAlign='center';const dk=[5,10,20,50,100].find(s=>r.dist/1000/s<=w/90)||100;for(let d=dk;d<r.dist/1000-dk*.3;d+=dk)if(Math.abs(x(d*1000)-x(r.dIn))>52)px.fillText(d+' km',x(d*1000),h-9);
  px.fillStyle='#f0564a';px.fillRect(x(r.dIn)-1,T-4,2,h-T-B+4);px.fillStyle='#ffd3ce';px.fillText('Abwurf',Math.max(L+22,Math.min(w-30,x(r.dIn))),h-9);
  // Legende
  px.textAlign='left';let lx=L;const lg=w>560?['verdeckt','Radar sieht dich, Tiefflug schützt','Nahbereich','voll im Schussfeld']:['verdeckt','gesehen','Nahbereich','Schussfeld'];lg.forEach((t,i)=>{px.fillStyle=C[i];px.fillRect(lx,8,12,4);px.fillStyle='#c5d0d7';px.fillText(t,lx+17,10);lx+=px.measureText(t).width+32});
  if(profX!=null){px.fillStyle='#fff';px.fillRect(x(profX),T,1.5,h-T-B)}}
pc.addEventListener('pointermove',e=>{const r=routes[S.mode];if(!r)return;const w=pc.getBoundingClientRect().width;profX=Math.max(0,Math.min(r.dist,(e.offsetX-46)/(w-58)*r.dist));draw()});pc.addEventListener('pointerleave',()=>{profX=null;draw()});

/* ---------- Live-Karte: War Thunder stellt seine Karte waehrend des Spiels unter localhost:8111 bereit ---------- */
const live={on:0,from:null,o:[],t:0,last:0,src:null,err:'',key:'',map:null,first:0},GAME=/^http:\/\/(localhost|127\.0\.0\.1|\[::1\]|10\.[\d.]+|192\.168\.[\d.]+|172\.(1[6-9]|2\d|3[01])\.[\d.]+):8111$/;
const num=v=>typeof v==='number'&&isFinite(v);
function liveIn(o,i){ // o: map_obj.json, i: map_info.json
  if(!Array.isArray(o)||!i||!Array.isArray(i.map_min)||!Array.isArray(i.map_max)||![...i.map_min,...i.map_max].every(num))return;
  const [x0,z0]=i.map_min,[x1,z1]=i.map_max,wx=x=>x0+x*(x1-x0),wz=y=>z1-y*(z1-z0);if(!(x1>x0&&z1>z0))return;
  live.last=Date.now();live.err='';
  live.o=o.slice(0,900).map(q=>{const c=Array.isArray(q['color[]'])?q['color[]'].map(Number):[1,3,5].map(k=>parseInt(String(q.color||'').slice(k,k+2),16)||0),f=num(q.sx)&&num(q.ex),x=f?(q.sx+q.ex)/2:q.x,y=f?(q.sy+q.ey)/2:q.y;if(!num(x)||!num(y))return null;
    const me=q.icon==='Player',foe=c[0]>c[2]+40&&c[0]>c[1]+40;return{type:String(q.type||''),icon:String(q.icon||''),x:wx(x),z:wz(y),dx:num(q.dx)?q.dx:0,dy:num(q.dy)?q.dy:0,foe,me}}).filter(Boolean);
  const me=live.o.find(q=>q.me);live.pos=me?[me.x,me.z]:null;
  const near=detect();if(near)return; liveSpots();draw()}
/* Karte, Seite und Gegner an den Flugfeldern erkennen */
function detect(){const f=live.o.filter(q=>q.type==='airfield');if(f.length<2)return 0;let b=null;
  for(const id in D.maps)for(const v of['a','b'])for(const t of[1,2]){const A=D.maps[id].v[v].filter(o=>o.k==='airfield'||o.k==='main');let n=0;for(const q of f)if(A.some(o=>(o.t!==t)===q.foe&&Math.hypot(o.x-q.x,o.z-q.z)<2500))n++;
    const cur=id===S.map&&v===cfg().variant&&t===cfg().team;if(n>=2&&n>=f.length*.6&&(!b||n>b.n||n===b.n&&cur))b={n,id,v,t}}
  live.map=b?b.id:null;if(!b)return 0;const k=[b.id,b.v,b.t].join();if(live.key===k||b.id===S.map&&b.v===cfg().variant&&b.t===cfg().team){live.key=k;return 0}
  live.key=k;S.map=b.id;S.foe=b.t===2?'ost':'west';const mn=D.maps[b.id].v[b.v].find(o=>o.k==='main'&&o.t===b.t),sd=sideList();S.side=Math.hypot(mn.x-sd[0].x,mn.z-sd[0].z)<5000?0:1;
  S.oi=null;S.dead=[];S.spots=[];S.spawn=null;S.force=null;view=null;closeTip();refresh();return 1}
/* Einzelne Fahrzeuge zu Zielen buendeln. Was schon auf der Karte steht, bleibt weg */
const LK=q=>/air.?def|spaa|sam/i.test(q.icon)?'spaa':/ship|boat|destroyer|cruiser|frigate|carrier/i.test(q.icon+q.type)?'ship':/track|tank|medium|heavy|light/i.test(q.icon)?'column':/wheel|truck/i.test(q.icon)?'convoy':null;
function liveSpots(){if(!loaded[S.map]||busy||!live.map||Date.now()-live.t<8000)return;live.t=Date.now();const t=cfg().team,B=D.maps[S.map].v[cfg().variant],cl=[];
  for(const q of live.o){if(!q.foe||!/ground_model|ship/i.test(q.type))continue;const k=LK(q);if(!k||B.some(o=>o.t!==t&&(k==='ship')===(o.k==='ship')&&(o.p||[[o.x,o.z]]).some(p=>Math.hypot(p[0]-q.x,p[1]-q.z)<(k==='ship'?6000:1500))))continue;
    let c=cl.find(c=>(c.k==='ship')===(k==='ship')&&Math.hypot(c.x-q.x,c.z-q.z)<2000);if(!c)cl.push(c={x:q.x,z:q.z,n:0,ks:{}});c.x=(c.x*c.n+q.x)/(c.n+1);c.z=(c.z*c.n+q.z)/(c.n+1);c.n++;c.ks[k]=(c.ks[k]||0)+1;c.k=Object.entries(c.ks).sort((a,b)=>b[1]-a[1])[0][0]}
  const old=S.spots.filter(o=>o.live),nw=cl.sort((a,b)=>b.n-a.n).slice(0,24),mv=Math.hypot((live.pos?.[0]??0)-(live.from?.[0]??0),(live.pos?.[1]??0)-(live.from?.[1]??0));
  const same=old.length===nw.length&&nw.every(c=>old.some(o=>o.k===c.k&&Math.hypot(o.x-c.x,o.z-c.z)<900));
  if(same&&!(S.here&&mv>6000)&&live.first)return;live.first=1;
  const cur=S.oi!=null?objs()[S.oi]:null,man=S.spots.filter(o=>!o.live),none=D.comps.findIndex(c=>!c.length);live.from=live.pos;
  const like=k=>k==='spaa'?B.find(o=>o.k==='cover'&&o.t!==t):k==='ship'?[...B,...Object.values(D.maps).flatMap(m=>m.v.a)].find(o=>o.k==='ship'&&o.t!==t&&o.c==='frigate'):null;
  S.spots=[...man,...nw.map(c=>({k:c.k,t:3-t,i:1,me:1,live:1,n:c.n,x:Math.round(c.x),z:Math.round(c.z),e:like(c.k)?.e||D.eras.map(()=>none)}))];
  if(cur&&cur.live){const j=S.spots.map((o,i)=>[o,i]).filter(([o])=>o.live&&o.k===cur.k).sort((a,b)=>Math.hypot(a[0].x-cur.x,a[0].z-cur.z)-Math.hypot(b[0].x-cur.x,b[0].z-cur.z))[0];S.oi=j&&Math.hypot(j[0].x-cur.x,j[0].z-cur.z)<6000?baseN()+j[1]:null}
  else if(cur&&cur.me)S.oi=baseN()+S.spots.indexOf(cur);
  if(typeof openTip==='number'&&openTip>=baseN())closeTip();refresh(1)}
async function livePull(){const g=async u=>{const r=await fetch('http://localhost:8111/'+u,{targetAddressSpace:'loopback',cache:'no-store',signal:AbortSignal.timeout(4000)});return r.json()};const [o,i]=await Promise.all([g('map_obj.json'),g('map_info.json')]);liveIn(o,i)}
function liveOn(b){live.on=b;S.live=b;clearInterval(live.iv);live.key='';live.first=0;live.t=0;if(!b){live.o=[];live.from=live.pos=null;S.here=0;const c=S.oi!=null&&objs()[S.oi]?.live;S.spots=S.spots.filter(o=>!o.live);if(c)S.oi=null;S.live=0;refresh(1);return}
  let n=0,pend=0;const tick=async()=>{if(document.hidden&&!opener)return;if(opener&&!opener.closed){opener.postMessage('nefp','*');if(live.last&&Date.now()-live.last>6000)live.err='weg'}
    else if(!pend&&(n<3||live.last)){pend=1;n++;try{await livePull()}catch(e){live.err=live.last&&Date.now()-live.last<6000?'':'zu'}pend=0}
    liveBox()};live.iv=setInterval(tick,1000);tick();drawBar();S.zone?drawZones():routes.length&&drawRight();liveBox()}
addEventListener('message',e=>{if(!live.on||!opener||e.source!==opener||!GAME.test(e.origin)||!e.data||e.data.nefp!==1)return;liveIn(e.data.o,e.data.i)});
const BM=()=>`javascript:(()=>{const U=${JSON.stringify(location.origin+location.pathname+'#live')},O=${JSON.stringify(location.origin)};open(U,'_blank');addEventListener('message',async e=>{if(e.origin!==O||e.data!=='nefp')return;try{const g=u=>fetch('/'+u).then(r=>r.json()),[o,i]=await Promise.all([g('map_obj.json'),g('map_info.json')]);e.source.postMessage({nefp:1,o,i},O)}catch(x){}})})()`;
function liveSec(){return S.live?el('div',{class:'sec',id:'live'}):null}
let liveSig='';function liveBox(){const b=$('#live');if(!b)return;const ok=live.last&&Date.now()-live.last<6000,O=objs(),fo=live.o.filter(q=>q.foe&&/aircraft/i.test(q.type)),me=live.pos;
  const near=me?fo.map(q=>Math.hypot(q.x-me[0],q.z-me[1])).sort((a,b)=>a-b)[0]:null,tg=ranks.filter(q=>O[q.oi]?.live&&!S.zone).slice(0,5);
  const sig=JSON.stringify([ok,live.map,live.err,live.o.length,fo.length,near&&Math.round(near/1000),tg.map(q=>[q.oi,q.risk]),S.oi,S.here,!!me,busy]);if(sig===liveSig&&b.children.length)return;liveSig=sig;
  const kids=[el('h3',{},'Live aus dem Spiel')];
  if(ok){kids.push(el('p',{},live.map?`Verbunden, ${D.maps[live.map].n}. ${live.o.length} Objekte auf der Spielkarte.`:'Verbunden, aber die Karte passt zu keiner der vier Nuclear-Escalation-Karten.'));
    if(near!=null)kids.push(el('p',{class:near<15000?'am':'mu'},`Nächster sichtbarer Gegnerjäger: ${km(near)}.`));
    if(tg.length)kids.push(el('h4',{style:'margin:10px 0 4px'},'Fahrende Ziele, bestes zuerst'),el('ul',{class:'tl'},tg.map(q=>{const o=O[q.oi];return el('li',{},el('button',{type:'button','aria-pressed':String(q.oi===S.oi),on:{click:()=>target(q.oi)}},el('span',{},KIND[o.k]),lvEl(q.risk),el('span',{class:'mu'},`${o.n} Fahrzeug${o.n>1?'e':''}${me?', '+km(Math.hypot(o.x-me[0],o.z-me[1]))+' entfernt':''}`)))})));
    else if(live.map&&!S.zone)kids.push(el('p',{class:'mu'},'Gerade sind keine zusätzlichen Bodenziele auf der Spielkarte.'));
    if(me)kids.push(el('label',{style:'display:flex;gap:8px;align-items:center;margin-top:9px'},el('input',{type:'checkbox',checked:!!S.here,on:{change:e=>{S.here=e.target.checked?1:0;live.from=live.pos;refresh(1)}}}),'Route ab meiner Position'))}
  else{kids.push(el('p',{},live.err?'Kein Kontakt zum Spiel.':'Suche das laufende Spiel …'),
    el('p',{class:'mu',style:'margin-top:6px'},'War Thunder zeigt seine Karte während eines Gefechts selbst im Browser an. So holst du sie hierher:'),
    el('ol',{class:'lv-h'},el('li',{},'Zieh diesen Knopf in deine Lesezeichenleiste: ',el('a',{class:'btn pri',href:BM(),on:{click:e=>e.preventDefault()}},'Flugplaner live')),el('li',{},'Im Gefecht ',el('a',{href:'http://localhost:8111',target:'_blank',rel:'noopener'},'localhost:8111'),' öffnen. Dort siehst du die Spielkarte.'),el('li',{},'Auf dieser Seite das Lesezeichen anklicken. Der Flugplaner öffnet sich verbunden. Den Tab mit der Spielkarte offen lassen.')),
    el('p',{class:'mu'},'Fragt der Browser nach Zugriff auf Apps auf diesem Gerät, kannst du auch das erlauben. Dann klappt es eventuell ohne Lesezeichen.'))}
  b.replaceChildren(...kids)}
function paintLive(){if(!S.live)return;for(const q of live.o){if(q.type==='airfield'||/respawn/.test(q.type))continue;const x=X(q.x),y=Z(q.z),c=q.me?'#fff':q.foe?'#ff4a3d':'#5fc0ff';
    if(q.me||/aircraft/i.test(q.type)){arrow(x,y,Math.atan2(q.dy,q.dx),q.me?13:10,'#0c1216');arrow(x,y,Math.atan2(q.dy,q.dx),q.me?10:7.5,c)}
    else{cx.fillStyle='#0c1216';cx.fillRect(x-4,y-4,8,8);cx.fillStyle=c;cx.fillRect(x-2.5,y-2.5,5,5)}}}

/* ---------- Start ---------- */
(async()=>{try{
  [D,M]=await Promise.all(['data/maps.json','data/planes.json'].map(async u=>{const r=await fetch(u+VER);if(!r.ok)throw new Error(u+' fehlt');return r.json()}));W=M.weapons;P=M.planes;
  if(!D.maps[S.map])S.map='archipelago';await ask('init',{data:D});
  $('#foot').innerHTML=`Spieldaten ${D.version} aus dem <a href="https://github.com/gszabi99/War-Thunder-Datamine">War Thunder Datamine</a>. Geländehöhen und Idee von <a href="https://majorlier.github.io/nuclear-thunder-interactive-map/">majorlier</a>. Fanprojekt, nicht von Gaijin.`;
  const wantLive=location.hash==='#live';let hs=location.hash.slice(1);if(wantLive){try{hs=JSON.parse(localStorage.getItem('nefp')||'{}').hash||''}catch(e){hs=''}}
  const h=decodeURIComponent(hs).split('/');drawLayers();
  if(P[h[0]]?.lo_&&D.maps[h[1]]){S.p=h[0];S.map=h[1];S.side=+h[2]?1:0;S.foe=h[3]==='ost'?'ost':'west';S.era=erasFor(P[S.p].br).includes(+h[4])?+h[4]:eraOf(P[S.p].br);S.phase=Math.min(2,+h[5]||0);S.oi=h[6]?+h[6]:null;if(FAM[h[7]])S.force=h[7];M.nations.forEach(n=>n.cols.flat().forEach(i=>i.u.includes(S.p)&&(S.nation=n.id)));show('plan');tab('map');if(wantLive)S.live=1;refresh();if(wantLive)liveOn(1)}
  else{if(wantLive)S.live=1;show('tree')}
  document.fonts?.ready.then(draw)
}catch(e){console.error(e);$('#treeinfo').textContent='Die Daten konnten nicht geladen werden ('+e.message+'). Lade die Seite neu. Lokal geöffnet braucht sie einen kleinen Webserver, zum Beispiel: python -m http.server';}})();
