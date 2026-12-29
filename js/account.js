'use strict';
/* Konto, Abgleich, Rangliste und Besucherzaehlung. Ohne Backend (z. B. GitHub Pages) bleibt alles davon unsichtbar */
(()=>{
const A={me:null,cfg:null,board:'gesamt'},DLG=el('dialog',{id:'konto','aria-label':_t('Konto',"Account")}),KEY='nefp-uid';
const ERR={vergeben:_t('Der Name ist schon vergeben.',"That name is already taken."),name:_t('3 bis 24 Zeichen: Buchstaben, Zahlen, Leerzeichen, Punkt, Strich.',"3 to 24 characters: letters, digits, space, dot, dash."),email:_t('Diese E-Mail-Adresse stimmt nicht.',"That email address is not valid."),code:_t('Der Code ist falsch oder abgelaufen.',"The code is wrong or has expired."),warten:_t('Zu viele Versuche. Warte eine Minute.',"Too many attempts. Wait a minute."),versand:_t('Der Code konnte nicht verschickt werden.',"The code could not be sent."),nicht_angemeldet:_t('Bitte melde dich neu an.',"Please sign in again.")};
async function api(u,method='GET',d){const r=await fetch('/api/'+u,{method,headers:d?{'content-type':'application/json'}:{},body:d?JSON.stringify(d):undefined});const j=r.status===204?null:await r.json().catch(()=>null);if(!r.ok){const e=new Error(ERR[j?.error]||_t('Das hat nicht geklappt. Versuch es später noch einmal.',"That did not work. Try again later."));e.code=j?.error;e.status=r.status;throw e}return j}
const store=(k,v)=>{try{return v===undefined?localStorage.getItem(k):v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){return null}};

/* ---------- Abgleich ---------- */
const uuid=()=>crypto.randomUUID(),out=m=>({id:m.id,at:m.at,map:m.map,plane:m.p,kills:{...m.k},deaths:m.d}),sig=m=>JSON.stringify([m.k,m.d,m.p]);
let quiet=0,tm=0,run=null,again=0;
function apply(d){quiet=1;GA=d.garage;const loc=new Map(SC.m.filter(m=>m.id).map(m=>[m.id,m])),L=d.matches.map(q=>{const o=loc.get(q.id);loc.delete(q.id);return o&&o.pts>=q.points?(o.s||=sig(o),o):{id:q.id,s:1,at:Date.parse(q.played_at),map:q.map,p:q.plane,pts:q.points,k:q.kills,d:q.deaths,lt:o?.lt||0}});
  SC.m=[...L,...[...loc.values()].filter(m=>!m.s||d.matches.length>=200),...SC.m.filter(m=>!m.id)].sort((a,b)=>a.at-b.at);const known=d.matches.reduce((a,q)=>a+q.points,0);SC.pts=Math.max(0,d.points-known)+SC.m.reduce((a,m)=>a+m.pts,0);gsave();quiet=0;updateGarageCount();if(S.view==='garage')drawGarage();if(S.view==='rank')drawRank();if(S.view==='tree'&&P)drawTree()}
async function first(){const last=store(KEY);let d=A.me;
  if(last&&last!==d.id){GA=[];SC={pts:0,ids:SC.ids,m:[]}} // anderes Konto auf diesem Geraet: nichts vermischen
  else{SC.m.forEach(m=>m.id||=uuid());const L=SC.m.filter(m=>!m.s||m.s!==1&&m.s!==sig(m)),p={};if(!last)p.garage=[...new Set([...d.garage,...GA])];if(L.length)p.matches=L.map(out);if(p.garage||p.matches){await api('me','PUT',p);L.forEach(m=>m.s=sig(m))}d=await api('me')}
  store(KEY,d.id);A.me=d;A.ga=JSON.stringify(d.garage);apply(d);btn()}
function push(){if(!A.me||quiet)return;clearTimeout(tm);tm=setTimeout(async()=>{if(run){again=1;return}const p={},g=JSON.stringify(GA),L=SC.m.filter(m=>(m.id||=uuid(),!m.s||m.s!==1&&m.s!==sig(m)));if(g!==A.ga)p.garage=GA;if(L.length)p.matches=L.map(out);if(!p.garage&&!p.matches)return;
    run=api('me','PUT',p);try{await run;A.ga=g;if(L.length){L.forEach((m,i)=>m.s=sig({k:p.matches[i].kills,d:p.matches[i].deaths,p:p.matches[i].plane}));quiet=1;gsave();quiet=0;track('match')}}catch(e){if(e.status===401){A.me=null;btn()}}run=null;if(again){again=0;push()}},1500)}
addEventListener('nefp:save',push);
addEventListener('nefp:reset',()=>{if(A.me)api('me?nur=gefechte','DELETE').catch(()=>{})});

/* ---------- Fenster ---------- */
const B=el('button',{type:'button',id:'kontobtn',on:{click:open}});
function btn(){B.textContent=A.me?(A.me.name||_t('Konto',"Account")):_t('Anmelden',"Sign in")}
function open(){draw();DLG.showModal()}
const msg=el('p',{class:'kmsg',role:'alert'}),say_=(t,ok)=>{msg.textContent=t||'';msg.classList.toggle('ok',!!ok)};
const go=(b,fn)=>async e=>{e?.preventDefault?.();b=b||e.currentTarget;b.disabled=true;say_('');try{await fn()}catch(x){say_(x.message);if(x.code==='nicht_angemeldet'){A.me=null;btn();draw()}}b.disabled=false};
function draw(){say_('');const head=t=>el('div',{class:'khead'},el('h2',{},t),el('button',{type:'button',class:'kx','aria-label':_t('Schließen',"Close"),on:{click:()=>DLG.close()}},'×'));
  if(!A.me){const pr=A.cfg.providers,mail=el('input',{type:'email',required:true,autocomplete:'email',placeholder:_t('E-Mail-Adresse',"Email address"),'aria-label':_t('E-Mail-Adresse',"Email address")}),code=el('input',{inputmode:'numeric',autocomplete:'one-time-code',placeholder:_t('Code aus der E-Mail',"Code from the email"),'aria-label':_t('Code aus der E-Mail',"Code from the email"),hidden:true}),sb=el('button',{class:'btn',type:'submit'},_t('Code schicken',"Send code"));
    DLG.replaceChildren(head(_t('Anmelden',"Sign in")),el('p',{},_t('Mit Konto bleiben Garage, Punkte und Rang erhalten, auch auf anderen Geräten. Ohne Konto funktioniert der Planer genauso.',"With an account your garage, points and rank are kept, on other devices too. The planner works just the same without one.")),
      pr.includes('discord')?el('a',{class:'btn pri kwide',href:'/api/auth/login'},_t('Mit Discord anmelden',"Sign in with Discord")):'',
      pr.includes('email')?el('form',{class:'kform',on:{submit:e=>go(sb,async()=>{e.preventDefault();if(code.hidden){await api('auth/email','POST',{email:mail.value});code.hidden=false;code.required=true;mail.readOnly=true;sb.textContent=_t('Anmelden',"Sign in");code.focus();say_(_t('Code verschickt. Schau auch im Spam-Ordner nach.',"Code sent. Check your spam folder too."),1)}else{await api('auth/email','POST',{email:mail.value,code:code.value});await load(1);draw()}})(e)}},mail,code,sb):'',
      msg,el('p',{class:'mu ksm'},_t('Was dabei gespeichert wird, steht im ',"What is stored is explained in the "),el('a',{href:'datenschutz.html'},_t('Datenschutz',"privacy policy")),'.'));return}
  const m=A.me,name=el('input',{type:'text',value:m.name||'',maxlength:24,placeholder:_t('Anzeigename',"Display name"),'aria-label':_t('Anzeigename',"Display name")}),pub=el('input',{type:'checkbox',checked:!!m.public}),sv=el('button',{class:'btn pri',type:'submit'},_t('Speichern',"Save"));
  DLG.replaceChildren(head(_t('Dein Konto',"Your account")),el('p',{class:'mu'},m.email||_t('Angemeldet mit Discord',"Signed in with Discord")),
    el('form',{class:'kform',on:{submit:e=>go(sv,async()=>{await api('me','PUT',{name:name.value,public:pub.checked});m.name=name.value.trim();m.public=pub.checked;btn();say_(_t('Gespeichert.',"Saved."),1);if(S.view==='rank')drawRank()})(e)}},el('label',{},_t('Anzeigename',"Display name"),name),el('label',{class:'ck'},pub,_t('In der öffentlichen Rangliste zeigen: Name, Punkte und Zahl der Gefechte',"Show in the public leaderboard: name, points and number of matches")),sv),
    msg,m.admin?el('div',{},el('button',{class:'btn',type:'button',on:{click:go(null,stats)}},_t('Nutzerzahlen ansehen',"View usage numbers")),el('div',{id:'kstats'})):'',
    el('div',{class:'krow'},el('a',{class:'link',href:'/api/me?export=1',download:''},_t('Meine Daten herunterladen',"Download my data")),el('button',{class:'link',type:'button',on:{click:go(null,async()=>{await api('auth/logout','POST',{});A.me=null;btn();DLG.close()})}},_t('Abmelden',"Sign out")),
      el('button',{class:'link rd',type:'button',on:{click:go(null,async()=>{if(!confirm(_t('Konto mit Garage, Punkten und Gefechten endgültig löschen? Das lässt sich nicht rückgängig machen.',"Permanently delete the account with garage, points and matches? This cannot be undone.")))return;await api('me','DELETE');A.me=null;store(KEY,null);btn();DLG.close()})}},_t('Konto löschen',"Delete account"))))}
async function stats(){const d=await api('stats'),N={visit:_t('Besucher',"Visitors"),plan:_t('Einsatz geplant',"Mission planned"),live:_t('Live verbunden',"Live connected"),match:_t('Gefecht gezählt',"Match counted"),login:_t('Angemeldet',"Signed in")},days=[...new Set(d.days.map(q=>q.day))].slice(0,14);
  $('#kstats').replaceChildren(el('p',{},_t(`Konten: ${nf(d.users)} (letzte 7 Tage: ${nf(d.new7)} neu, ${nf(d.active7)} aktiv). Gefechte: ${nf(d.matches)}.`,`Accounts: ${nf(d.users)} (last 7 days: ${nf(d.new7)} new, ${nf(d.active7)} active). Matches: ${nf(d.matches)}.`)),el('div',{class:'kt'},el('table',{},el('thead',{},el('tr',{},el('th',{},_t('Tag',"Day")),...Object.values(N).map(t=>el('th',{},t)))),el('tbody',{},days.map(t=>el('tr',{},el('td',{},t.split('-').reverse().slice(0,2).join('.')+'.'),...Object.keys(N).map(e=>el('td',{},nf(d.days.find(q=>q.day===t&&q.event===e)?.visitors||0)))))))))}

/* ---------- Rangliste auf der Rang-Seite ---------- */
async function board(){if(!A.cfg?.account||S.view!=='rank')return;const p=$('#rank .page');if(!p||$('#board'))return;const box=el('section',{id:'board'});p.querySelector('.ladder')?.previousElementSibling?.before(box);await fillBoard(box)}
async function fillBoard(box){const T={woche:_t('7 Tage',"7 days"),monat:_t('30 Tage',"30 days"),gesamt:_t('Gesamt',"All time")},list=el('div',{},el('p',{class:'mu'},_t('Lade …',"Loading …")));
  box.replaceChildren(el('div',{class:'bhead'},el('h3',{},_t('Rangliste',"Leaderboard")),el('div',{class:'seg'},Object.entries(T).map(([k,t])=>el('button',{type:'button','aria-pressed':String(k===A.board),on:{click:()=>{A.board=k;fillBoard(box)}}},t)))),list);
  try{const d=await api('board?zeit='+A.board);list.replaceChildren(d.length?el('ol',{class:'blist'},d.map((q,i)=>el('li',{class:A.me?.public&&A.me.name===q.name?'me':''},el('b',{},i+1),el('span',{},q.name),el('span',{class:'mu'},_t(`${nf(q.matches)} Gefecht${q.matches===1?'':'e'}`,`${nf(q.matches)} match${q.matches===1?'':'es'}`)),el('b',{},nf(q.points))))):el('p',{class:'mu'},_t('Noch niemand in dieser Zeit.',"Nobody in this period yet.")));
    if(!A.me?.public)list.append(el('p',{class:'mu',style:'margin-top:10px'},el('button',{class:'link',type:'button',on:{click:open}},A.me?_t('Mich in der Rangliste zeigen',"Show me in the leaderboard"):_t('Anmelden und mitmachen',"Sign in and join"))))}catch(e){list.replaceChildren(el('p',{class:'mu'},e.message))}}
addEventListener('nefp:rank',board);

/* ---------- Zaehlung: nur Ereignisname, keine Kennung im Browser ---------- */
const did={};function track(e){if(!A.cfg?.track||did[e]&&e!=='match'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl)return;did[e]=1;fetch('/api/track',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({e}),keepalive:true}).catch(()=>{})}

async function load(fresh){try{A.me=await api('me')}catch(e){A.me=null;btn();return}if(fresh)track('login');btn();await first().catch(()=>{})}
(async()=>{if(/\.github\.io$/.test(location.hostname))return;try{A.cfg=await(await fetch('/api/config')).json()}catch(e){return}if(!A.cfg?.account)return;
  document.body.append(DLG);DLG.addEventListener('click',e=>{if(e.target===DLG)DLG.close()});$('#livebtn').after(B);btn();track('visit');
  new MutationObserver(()=>{if(!$('#plan').hidden)track('plan');if($('#livebtn').dataset.s==='ok')track('live')}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden','data-s']});
  const q=new URLSearchParams(location.search).get('konto');for(let i=0;i<100&&!P;i++)await new Promise(r=>setTimeout(r,100));
  if(q)history.replaceState(null,'',location.pathname+location.hash);await load(q==='ok');if(q==='fehler'){open();say_(_t('Die Anmeldung wurde abgebrochen oder ist abgelaufen.',"Sign-in was cancelled or has expired."))}else if(q==='ok'&&A.me&&!A.me.name)open();board()})();
})();
