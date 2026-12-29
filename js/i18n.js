'use strict';
/* Sprache: Englisch zuerst, Deutsch ueber den Umschalter oder ?lang=de. _t(deutsch, englisch) gibt den passenden Text */
const LANG=(()=>{let l=new URLSearchParams(location.search).get('lang');try{if(l==='de'||l==='en')localStorage.setItem('nefp-lang',l);else l=localStorage.getItem('nefp-lang')}catch(e){}return l==='de'?'de':'en'})();
const _t=(de,en)=>LANG==='de'?de:en;
/* Namen aus den Spieldaten liegen auf Deutsch vor */
const NM=[[/\(Früh\)/g,'(Early)'],[/\(Spät\)/g,'(Late)'],[/Früh/g,'Early'],[/Spät/g,'Late'],[/^Jäger$/,'Fighter'],[/8-cm Flz\.-Rakete/,'8 cm FFAR'],[/^Archipel$/,'Archipelago'],[/^Kamtschatka$/,'Kamchatka']];
const nameEn=s=>NM.reduce((a,[r,t])=>a.replace(r,t),s);
function dataEn(o){if(LANG==='de'||!o||typeof o!=='object')return;for(const k in o){const v=o[k];if(typeof v==='string'){if(/[äöüßÄÖÜ]|Archipel|Kamtschatka|Flz\./.test(v))o[k]=nameEn(v)}else dataEn(v)}}
/* data-de / data-en: Text der anderen Sprache, dazu data-de-placeholder und data-de-aria */
(()=>{document.documentElement.lang=LANG;for(const e of document.querySelectorAll('[data-l]'))e.hidden=e.dataset.l!==LANG;for(const e of document.querySelectorAll('[data-'+LANG+']'))e.innerHTML=e.dataset[LANG];
  for(const e of document.querySelectorAll('[data-'+LANG+'-placeholder]'))e.placeholder=e.getAttribute('data-'+LANG+'-placeholder');
  for(const e of document.querySelectorAll('[data-'+LANG+'-aria]'))e.setAttribute('aria-label',e.getAttribute('data-'+LANG+'-aria'));
  const t=document.querySelector('meta[name="title-'+LANG+'"]');if(t)document.title=t.content;
  const b=document.getElementById('lang');if(b){b.textContent=LANG==='de'?'EN':'DE';b.title=LANG==='de'?'Switch to English':'Auf Deutsch umschalten';b.setAttribute('aria-label',b.title);b.onclick=()=>{try{localStorage.setItem('nefp-lang',LANG==='de'?'en':'de')}catch(e){}const u=new URL(location.href);u.searchParams.delete('lang');if(u.href===location.href)location.reload();else{history.replaceState(null,'',u);location.reload()}}}})();
